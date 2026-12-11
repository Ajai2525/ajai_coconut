import os
from flask import Flask, jsonify
from flask_cors import CORS
from .config import Config
from .extensions import db
from .migrations import run_migrations
from .services.inventory import ensure_product_stocks_seeded
from .services.ai.manager import start_ai_scheduler


def create_app(config_object=Config):
    app = Flask(__name__)
    app.config.from_object(config_object)

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)
    os.makedirs(app.config["AI_ARTIFACTS_FOLDER"], exist_ok=True)

    CORS(app, resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}})
    db.init_app(app)

    from .routes.auth_routes import auth_bp
    from .routes.dashboard_routes import dashboard_bp
    from .routes.party_routes import party_bp
    from .routes.coconut_routes import coconut_bp
    from .routes.copra_routes import copra_bp
    from .routes.transport_routes import transport_bp
    from .routes.finance_routes import finance_bp
    from .routes.ai_routes import ai_bp
    from .routes.admin_routes import admin_bp
    from .routes.sync_routes import sync_bp
    from .routes.public_routes import public_bp

    app.register_blueprint(auth_bp)
    app.register_blueprint(dashboard_bp)
    app.register_blueprint(party_bp)
    app.register_blueprint(coconut_bp)
    app.register_blueprint(copra_bp)
    app.register_blueprint(transport_bp)
    app.register_blueprint(finance_bp)
    app.register_blueprint(ai_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(sync_bp)
    app.register_blueprint(public_bp)

    @app.get("/api/health")
    def health():
        return jsonify({"status": "ok", "service": "CocoSmart API"})

    with app.app_context():
        run_migrations()
        ensure_product_stocks_seeded()

    start_ai_scheduler(app)
    return app
