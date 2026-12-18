"""movimientos de stock con hora real

Revision ID: 3f2a9c1d7e40
Revises: 6851dc90b1f9
Create Date: 2026-12-18 13:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '3f2a9c1d7e40'
down_revision: Union[str, Sequence[str], None] = '6851dc90b1f9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.alter_column('movimientos_stock', 'creado_en', server_default=sa.text('clock_timestamp()'))


def downgrade() -> None:
    """Downgrade schema."""
    op.alter_column('movimientos_stock', 'creado_en', server_default=sa.text('now()'))
