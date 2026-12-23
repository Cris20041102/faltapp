"""oferta académica del próximo semestre y lo que elige cada uno

Revision ID: 0016
Revises: 0015
Create Date: 2026-12-23 12:00:00

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0016'
down_revision: Union[str, Sequence[str], None] = '0015'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('offers',
                    sa.Column('id', sa.Integer(), nullable=False),
                    sa.Column('portal', sa.String(length=80), nullable=False),
                    sa.Column('career', sa.String(length=120), nullable=False),
                    sa.Column('term', sa.String(length=20), nullable=False),
                    sa.Column('courses', sa.JSON(), nullable=False),
                    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
                    sa.Column('updated_by', sa.Integer(), nullable=True),
                    sa.ForeignKeyConstraint(['updated_by'], ['users.id'], ondelete='SET NULL'),
                    sa.PrimaryKeyConstraint('id'),
                    sa.UniqueConstraint('portal', 'career', 'term', name='uq_offers_portal_career_term'))
    op.create_table('plan_choices',
                    sa.Column('user_id', sa.Integer(), nullable=False),
                    sa.Column('offer_id', sa.Integer(), nullable=False),
                    sa.Column('courses', sa.JSON(), nullable=False),
                    sa.Column('sections', sa.JSON(), nullable=False),
                    sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False),
                    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
                    sa.ForeignKeyConstraint(['offer_id'], ['offers.id'], ondelete='CASCADE'),
                    sa.PrimaryKeyConstraint('user_id', 'offer_id'))


def downgrade() -> None:
    op.drop_table('plan_choices')
    op.drop_table('offers')
