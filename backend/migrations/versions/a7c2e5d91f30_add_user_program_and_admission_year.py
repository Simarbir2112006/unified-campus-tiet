"""add user program_code and admission_year

Revision ID: a7c2e5d91f30
Revises: dc9a28605e1b
Create Date: 2026-12-04 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
import sqlmodel


# revision identifiers, used by Alembic.
revision: str = 'a7c2e5d91f30'
down_revision: Union[str, None] = 'dc9a28605e1b'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('users', sa.Column('program_code', sqlmodel.sql.sqltypes.AutoString(), nullable=True))
    op.add_column('users', sa.Column('admission_year', sa.Integer(), nullable=True))
    # Backfill existing students; same format as app.core.email_rules.STUDENT_EMAIL.
    op.execute(
        r"""
        UPDATE users SET program_code = m.parts[2], admission_year = 2000 + m.parts[3]::int
        FROM (
            SELECT id, regexp_match(lower(email), '^([a-z]+[0-9]{0,2})_([a-z]{2,5})([0-9]{2})@thapar\.edu$') AS parts
            FROM users WHERE role = 'student'
        ) AS m
        WHERE users.id = m.id AND m.parts IS NOT NULL
        """
    )


def downgrade() -> None:
    op.drop_column('users', 'admission_year')
    op.drop_column('users', 'program_code')
