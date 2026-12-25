import click
from flask import Flask
from flask_cors import CORS
from dotenv import load_dotenv

from config.errors import register_error_handlers
from routes.auth_routes import auth_bp
from routes.profile_routes import profile_bp
from routes.family_routes import family_bp
from routes.emergency_routes import emergency_bp
from routes.task_routes import tasks_bp
from routes.purchase_routes import purchases_bp
from routes.document_routes import documents_bp
from routes.appliance_routes import appliances_bp
from routes.event_routes import events_bp
from routes.calendar_routes import calendar_bp
from routes.maintenance_routes import maintenance_bp
from routes.notification_routes import notifications_bp
from routes.dashboard_routes import dashboard_bp
from models.reminder_model import send_due_reminders

load_dotenv()

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

register_error_handlers(app)

app.register_blueprint(auth_bp)
app.register_blueprint(profile_bp)
app.register_blueprint(family_bp)
app.register_blueprint(emergency_bp)
app.register_blueprint(tasks_bp)
app.register_blueprint(purchases_bp)
app.register_blueprint(documents_bp)
app.register_blueprint(appliances_bp)
app.register_blueprint(events_bp)
app.register_blueprint(calendar_bp)
app.register_blueprint(maintenance_bp)
app.register_blueprint(notifications_bp)
app.register_blueprint(dashboard_bp)


@app.cli.command("send-reminders")
def send_reminders_command():
    """Daily job: renewal tasks, 30/15/7-day task reminders, a week's notice of events, old notification cleanup."""
    summary = send_due_reminders()
    click.echo(", ".join(f"{name.replace('_', ' ')}: {count}" for name, count in summary.items()))


@app.route("/")
def home():
    return "Connect.us Backend is Running!"


if __name__ == "__main__":
    app.run(debug=True)
