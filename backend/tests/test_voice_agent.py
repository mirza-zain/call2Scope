import json
import unittest
from unittest.mock import MagicMock, patch

from pydantic import ValidationError

import routers.webhook as webhook
from schemas import TenantSettingsUpdateRequest
from services import agent


class VoiceAgentServiceTests(unittest.TestCase):
    def test_transcribes_voice_note_and_rejects_empty_output(self):
        client = MagicMock()
        client.audio.transcriptions.create.return_value.text = "  We need a new website.  "

        with patch.object(agent, "_get_client", return_value=client):
            transcript = agent.transcribe_voice_note(b"voice-bytes")

        self.assertEqual(transcript, "We need a new website.")
        uploaded_audio = client.audio.transcriptions.create.call_args.kwargs["file"]
        self.assertEqual(uploaded_audio.name, "voice_note.ogg")
        self.assertEqual(uploaded_audio.read(), b"voice-bytes")

    def test_extract_brief_computes_missing_required_fields(self):
        client = MagicMock()
        client.chat.completions.create.return_value.choices[0].message.content = json.dumps(
            {
                "intent": "Launch an online store",
                "project_type": "E-commerce website",
                "features": "Product catalog",
                "timeline": None,
                "budget": None,
            }
        )

        with patch.object(agent, "_get_client", return_value=client):
            brief = agent.extract_brief(
                [{"role": "user", "content": "I need an online store."}]
            )

        self.assertEqual(brief["features"], ["Product catalog"])
        self.assertEqual(brief["missing_info"], ["timeline", "budget"])


class VoiceAgentWorkflowTests(unittest.TestCase):
    def test_voice_workflow_validates_settings(self):
        settings = TenantSettingsUpdateRequest(
            business_name="Test business",
            workflow_mode="voice_brief",
        )
        self.assertEqual(settings.workflow_mode, "voice_brief")
        self.assertIsNone(
            TenantSettingsUpdateRequest(
                business_name="Test business"
            ).workflow_mode
        )

        with self.assertRaises(ValidationError):
            TenantSettingsUpdateRequest(
                business_name="Test business",
                workflow_mode="unknown",
            )

    def test_incomplete_voice_intake_persists_history_and_sends_followup(self):
        tenant = {
            "tenant_id": "tenant-1",
            "owner_wa_effective": "15559999999",
        }
        with (
            patch.object(webhook, "_fetch_voice_conversation", return_value=[]),
            patch.object(
                webhook,
                "extract_brief",
                return_value={"missing_info": ["timeline", "budget"]},
            ),
            patch.object(webhook, "get_reply", return_value="What is your timeline?"),
            patch.object(webhook, "_save_voice_conversation") as save_conversation,
            patch.object(webhook, "_complete_voice_brief") as complete_brief,
            patch.object(webhook, "send_whatsapp_message") as send_message,
        ):
            webhook._process_voice_agent_message(
                tenant,
                "15551111111",
                {"text": {"body": "I need a website"}},
                "text",
                "phone-id",
            )

        save_conversation.assert_called_once_with(
            "tenant-1",
            "15551111111",
            [
                {"role": "user", "content": "I need a website"},
                {"role": "assistant", "content": "What is your timeline?"},
            ],
        )
        complete_brief.assert_not_called()
        send_message.assert_called_once_with(
            "15551111111", "What is your timeline?", "phone-id"
        )

    def test_audio_webhook_transcribes_note_before_intake(self):
        tenant = {
            "tenant_id": "tenant-1",
            "owner_wa_effective": "15559999999",
        }
        with (
            patch.object(webhook, "_fetch_media_from_meta", return_value=b"voice-bytes"),
            patch.object(
                webhook, "transcribe_voice_note", return_value="I need a website"
            ) as transcribe,
            patch.object(webhook, "_fetch_voice_conversation", return_value=[]),
            patch.object(
                webhook,
                "extract_brief",
                return_value={"missing_info": ["timeline", "budget"]},
            ),
            patch.object(webhook, "get_reply", return_value="What is your timeline?"),
            patch.object(webhook, "_save_voice_conversation") as save_conversation,
            patch.object(webhook, "send_whatsapp_message"),
        ):
            webhook._process_voice_agent_message(
                tenant,
                "15551111111",
                {"audio": {"id": "media-id"}},
                "audio",
                "phone-id",
            )

        transcribe.assert_called_once_with(b"voice-bytes")
        self.assertEqual(
            save_conversation.call_args.args[2][0],
            {"role": "user", "content": "I need a website"},
        )

    def test_completed_voice_intake_is_saved_and_sent_to_owner(self):
        tenant = {
            "tenant_id": "tenant-1",
            "owner_wa_effective": "+15559999999",
        }
        brief = {
            "intent": "Launch a store",
            "project_type": "E-commerce",
            "features": ["Catalog", "Payments"],
            "timeline": "Two months",
            "budget": "$5,000",
            "missing_info": [],
        }
        with (
            patch.object(webhook, "_fetch_voice_conversation", return_value=[]),
            patch.object(webhook, "extract_brief", return_value=brief),
            patch.object(webhook, "_complete_voice_brief") as complete_brief,
            patch.object(webhook, "send_whatsapp_message") as send_message,
        ):
            webhook._process_voice_agent_message(
                tenant,
                "15551111111",
                {"text": {"body": "Build an ecommerce store"}},
                "text",
                "phone-id",
            )

        complete_brief.assert_called_once()
        self.assertEqual(send_message.call_count, 2)
        self.assertIn("project brief", send_message.call_args_list[0].args[1])
        self.assertIn("Project: E-commerce", send_message.call_args_list[1].args[1])
        self.assertEqual(send_message.call_args_list[1].args[0], "15559999999")

    def test_webhook_routes_unmatched_voice_mode_text_into_agent(self):
        event = {
            "entry": [
                {
                    "changes": [
                        {
                            "value": {
                                "metadata": {"phone_number_id": "phone-id"},
                                "messages": [
                                    {
                                        "from": "15551111111",
                                        "type": "text",
                                        "text": {"body": "I need help with a project"},
                                    }
                                ],
                            }
                        }
                    ]
                }
            ]
        }
        tenant = {"tenant_id": "tenant-1"}
        with (
            patch.object(
                webhook, "_fetch_latest_active_session_for_phone", return_value=None
            ),
            patch.object(webhook, "_fetch_voice_agent_tenant", return_value=tenant),
            patch.object(webhook, "_process_voice_agent_message") as process_message,
        ):
            webhook._process_meta_event(event)

        process_message.assert_called_once()
        self.assertEqual(process_message.call_args.args[0], tenant)
        self.assertEqual(process_message.call_args.args[3], "text")


if __name__ == "__main__":
    unittest.main()
