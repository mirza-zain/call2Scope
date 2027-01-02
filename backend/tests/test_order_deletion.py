import unittest
from unittest.mock import MagicMock, patch

from fastapi import HTTPException

from routers.orders import delete_rejected_order


class OrderDeletionTests(unittest.TestCase):
    def _db_connection(self, fetchone_results):
        connection = MagicMock()
        connection.__enter__.return_value = connection
        cursor = MagicMock()
        cursor.fetchone.side_effect = fetchone_results
        connection.cursor.return_value.__enter__.return_value = cursor
        return connection, cursor

    def test_deletes_rejected_order_for_current_tenant(self):
        connection, cursor = self._db_connection([{"order_code": "ORD-ABCD"}])

        with patch("routers.orders.get_conn", return_value=connection):
            result = delete_rejected_order(
                "ord-abcd", {"tenant_id": "tenant-1"}
            )

        self.assertEqual(
            result,
            {"order_code": "ORD-ABCD", "deleted": True},
        )
        delete_sql, params = cursor.execute.call_args.args
        self.assertIn("status = 'rejected'", delete_sql)
        self.assertEqual(params, ("ORD-ABCD", "tenant-1"))
        connection.commit.assert_called_once()

    def test_refuses_to_delete_order_that_is_not_rejected(self):
        connection, cursor = self._db_connection(
            [None, {"status": "confirmed"}]
        )

        with patch("routers.orders.get_conn", return_value=connection):
            with self.assertRaises(HTTPException) as raised:
                delete_rejected_order("ORD-ABCD", {"tenant_id": "tenant-1"})

        self.assertEqual(raised.exception.status_code, 409)
        connection.commit.assert_not_called()
        self.assertEqual(cursor.execute.call_count, 2)


if __name__ == "__main__":
    unittest.main()
