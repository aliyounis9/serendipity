from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine

from app.config import settings
from app.models import Base

if context.config.config_file_name is not None:
    fileConfig(context.config.config_file_name)

# The same DATABASE_URL as the app, so one command works locally and, with
# DATABASE_URL set to the admin URL, on the hosted database.
url = settings.database_url.get_secret_value()

if context.is_offline_mode():
    # `alembic upgrade head --sql` prints the SQL without connecting, for review.
    context.configure(url=url, target_metadata=Base.metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()
else:
    with create_engine(url).connect() as connection:
        context.configure(connection=connection, target_metadata=Base.metadata)
        with context.begin_transaction():
            context.run_migrations()
