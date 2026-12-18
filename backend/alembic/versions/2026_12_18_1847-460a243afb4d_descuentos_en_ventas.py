"""descuentos en ventas

Revision ID: 460a243afb4d
Revises: 05ff5f4e7043
Create Date: 2026-12-18 18:47:45.054555

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '460a243afb4d'
down_revision: Union[str, Sequence[str], None] = '05ff5f4e7043'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('venta_descuentos',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('venta_id', sa.Uuid(), nullable=False),
    sa.Column('promo_id', sa.Uuid(), nullable=False),
    sa.Column('nombre', sa.String(length=120), nullable=False),
    sa.Column('monto', sa.BigInteger(), nullable=False),
    sa.CheckConstraint('monto > 0', name=op.f('ck_venta_descuentos_monto_positivo')),
    sa.ForeignKeyConstraint(['promo_id'], ['promos.id'], name=op.f('fk_venta_descuentos_promo_id_promos')),
    sa.ForeignKeyConstraint(['venta_id'], ['ventas.id'], name=op.f('fk_venta_descuentos_venta_id_ventas'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_venta_descuentos'))
    )
    op.create_index(op.f('ix_venta_descuentos_venta_id'), 'venta_descuentos', ['venta_id'], unique=False)


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_index(op.f('ix_venta_descuentos_venta_id'), table_name='venta_descuentos')
    op.drop_table('venta_descuentos')
