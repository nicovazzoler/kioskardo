"""promos

Revision ID: 05ff5f4e7043
Revises: 3f2a9c1d7e40
Create Date: 2026-12-18 13:35:43.892655

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '05ff5f4e7043'
down_revision: Union[str, Sequence[str], None] = '3f2a9c1d7e40'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('promos',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('kiosko_id', sa.Uuid(), nullable=False),
    sa.Column('grupo_id', sa.Uuid(), nullable=True),
    sa.Column('nombre', sa.String(length=120), nullable=False),
    sa.Column('tipo', sa.Enum('destacado', 'lleva_paga', 'cantidad_precio', 'porcentaje', 'combo', name='tipopromo', native_enum=False, create_constraint=True, length=20), nullable=False),
    sa.Column('lleva', sa.Integer(), nullable=True),
    sa.Column('paga', sa.Integer(), nullable=True),
    sa.Column('cantidad', sa.Integer(), nullable=True),
    sa.Column('precio', sa.BigInteger(), nullable=True),
    sa.Column('porcentaje', sa.Integer(), nullable=True),
    sa.Column('hasta', sa.Date(), nullable=True),
    sa.Column('activa', sa.Boolean(), nullable=False),
    sa.Column('creado_en', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    sa.ForeignKeyConstraint(['kiosko_id'], ['kioskos.id'], name=op.f('fk_promos_kiosko_id_kioskos')),
    sa.PrimaryKeyConstraint('id', name=op.f('pk_promos'))
    )
    op.create_index(op.f('ix_promos_grupo_id'), 'promos', ['grupo_id'], unique=False)
    op.create_index(op.f('ix_promos_kiosko_id'), 'promos', ['kiosko_id'], unique=False)
    op.create_table('promo_productos',
    sa.Column('promo_id', sa.Uuid(), nullable=False),
    sa.Column('producto_id', sa.Uuid(), nullable=False),
    sa.Column('cantidad', sa.Integer(), nullable=False),
    sa.Column('orden', sa.Integer(), nullable=False),
    sa.ForeignKeyConstraint(['producto_id'], ['productos.id'], name=op.f('fk_promo_productos_producto_id_productos')),
    sa.ForeignKeyConstraint(['promo_id'], ['promos.id'], name=op.f('fk_promo_productos_promo_id_promos'), ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('promo_id', 'producto_id', name=op.f('pk_promo_productos'))
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table('promo_productos')
    op.drop_index(op.f('ix_promos_kiosko_id'), table_name='promos')
    op.drop_index(op.f('ix_promos_grupo_id'), table_name='promos')
    op.drop_table('promos')
