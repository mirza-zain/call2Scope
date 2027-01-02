import unittest
from unittest.mock import MagicMock, patch

import routers.webhook as webhook


class WebhookFlowTests(unittest.TestCase):
    def _db_connection(self):
        connection = MagicMock()
        connection.__enter__.return_value = connection
        connection.cursor.return_value.__enter__.return_value = MagicMock()
        return connection

    def _event(self, message):
        return {
            "entry": [
                {
                    "changes": [
                        {
                            "value": {
                                "metadata": {"phone_number_id": "phone-id"},
                                "messages": [message],
                            }
                        }
                    ]
                }
            ]
        }

    def test_media_download_uses_metadata_url_and_bearer_token(self):
        metadata_response = MagicMock(status_code=200)
        metadata_response.json.return_value = {"url": "https://media.example/image"}
        image_response = MagicMock(status_code=200, content=b"image-bytes")
        client = MagicMock()
        client.__enter__.return_value = client
        client.get.side_effect = [metadata_response, image_response]

        with (
            patch.object(webhook.httpx, "Client", return_value=client),
            patch.object(webhook, "META_ACCESS_TOKEN", "test-token"),
        ):
            result = webhook._fetch_media_from_meta("media-id")

        self.assertEqual(result, b"image-bytes")
        self.assertEqual(client.get.call_count, 2)
        self.assertEqual(
            client.get.call_args_list[1].kwargs["headers"],
            {"Authorization": "Bearer test-token"},
        )

    def test_cloudinary_url_matches_upload_helper_contract(self):
        with patch.object(
            webhook,
            "upload_payment_screenshot",
            return_value={"url": "https://cloudinary.example/proof.jpg"},
        ):
            result = webhook._upload_to_cloudinary(b"image", "proof.jpg")

        self.assertEqual(result, "https://cloudinary.example/proof.jpg")

    def test_customer_order_waits_for_proof_before_approval(self):
        session = {
            "tenant_id": "tenant-1",
            "owner_wa_effective": "+15559482749",
            "business_name": "Shop",
            "items": [{"name": "Item", "qty": 1, "sku": "SKU", "unit_price": 5}],
            "currency": "PKR",
            "subtotal": 5,
            "payment_mode": "manual_ss",
            "payment_details": "Account details",
        }
        connection = self._db_connection()
        message = {
            "from": "15551234567",
            "type": "text",
            "text": {"body": "Hi Shop! I want to complete order ORD-ABCD"},
        }

        with (
            patch.object(webhook, "_fetch_session_with_tenant", return_value=session),
            patch.object(webhook, "get_conn", return_value=connection),
            patch.object(webhook, "send_whatsapp_message") as send_message,
        ):
            webhook._process_meta_event(self._event(message))

        update_sql = connection.cursor.return_value.__enter__.return_value.execute.call_args.args[0]
        self.assertIn("status = 'awaiting_whatsapp'", update_sql)
        owner_notice = send_message.call_args_list[1].args[1]
        self.assertIn("Waiting for the customer's payment screenshot", owner_notice)
        self.assertNotIn("APPROVE", owner_notice)

    def test_image_caption_is_saved_and_included_in_owner_alert(self):
        active_session = {
            "order_code": "ORD-ABCD",
            "tenant_id": "tenant-1",
            "owner_wa_effective": "+15559482749",
            "currency": "PKR",
            "subtotal": 500,
            "delivery_address": None,
        }
        connection = self._db_connection()
        message = {
            "from": "15551234567",
            "type": "image",
            "image": {"id": "media-id", "caption": "Huma terrace mill Street, Karachi"},
        }

        with (
            patch.object(
                webhook,
                "_fetch_latest_active_session_for_phone",
                return_value=active_session,
            ),
            patch.object(webhook, "_fetch_media_from_meta", return_value=b"image"),
            patch.object(
                webhook,
                "_upload_to_cloudinary",
                return_value="https://cloudinary.example/proof.jpg",
            ),
            patch.object(webhook, "get_conn", return_value=connection),
            patch.object(webhook, "send_whatsapp_message") as send_message,
        ):
            webhook._process_meta_event(self._event(message))

        cursor = connection.cursor.return_value.__enter__.return_value
        update_sql, update_params = cursor.execute.call_args.args
        self.assertIn("delivery_address = COALESCE", update_sql)
        self.assertEqual(update_params[1], "Huma terrace mill Street, Karachi")
        self.assertEqual(update_params[0], "https://cloudinary.example/proof.jpg")
        self.assertIn("Address: Huma terrace mill Street, Karachi", send_message.call_args_list[1].args[1])
        self.assertIn("APPROVE ORD-ABCD", send_message.call_args_list[1].args[1])

    def test_manual_order_cannot_be_approved_without_proof(self):
        session = {
            "tenant_id": "tenant-1",
            "payment_mode": "manual_ss",
            "payment_proof": None,
        }

        with (
            patch.object(webhook, "get_conn") as get_conn,
            patch.object(webhook, "send_whatsapp_message") as send_message,
        ):
            webhook._handle_owner_command(
                "ORD-ABCD", "APPROVE ORD-ABCD", "15559482749", session, "phone-id"
            )

        get_conn.assert_not_called()
        self.assertIn("Payment proof has not been received", send_message.call_args.args[1])

    def test_owner_can_approve_after_payment_proof_is_saved(self):
        session = {
            "tenant_id": "tenant-1",
            "payment_mode": "manual_ss",
            "payment_proof": "https://cloudinary.example/proof.jpg",
            "customer_phone": "15551234567",
        }
        connection = self._db_connection()
        cursor = connection.cursor.return_value.__enter__.return_value
        cursor.fetchone.return_value = {"order_code": "ORD-ABCD"}

        with (
            patch.object(webhook, "get_conn", return_value=connection),
            patch.object(webhook, "send_whatsapp_message") as send_message,
        ):
            webhook._handle_owner_command(
                "ORD-ABCD", "APPROVE ORD-ABCD", "15559482749", session, "phone-id"
            )

        update_sql = cursor.execute.call_args.args[0]
        self.assertIn("payment_proof IS NOT NULL", update_sql)
        self.assertEqual(send_message.call_count, 2)
        self.assertIn("marked as CONFIRMED", send_message.call_args_list[0].args[1])
        self.assertIn("order ORD-ABCD has been confirmed", send_message.call_args_list[1].args[1])


if __name__ == "__main__":
    unittest.main()
