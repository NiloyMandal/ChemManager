import os
import logging
from datetime import datetime, timezone
from flask_restx import Namespace, Resource, fields
from flask import current_app
from utils.datetime_utils import IST, classify_timezone_warnings

logger = logging.getLogger(__name__)

debug_ns = Namespace("debug", description="Debug & Diagnostic APIs")

# =====================================================
# RESTX MODELS (Documentation Only)
# =====================================================

timezone_info_model = debug_ns.model("TimezoneInfo", {
    "system_timezone": fields.String(description="System TZ environment variable"),
    "system_time": fields.String(description="Current system time (locale)"),
    "utc_time": fields.String(description="Current UTC time"),
    "ist_time": fields.String(description="Current IST time (Asia/Kolkata)"),
    "utc_offset_from_ist": fields.String(description="Time difference IST - UTC"),
    "app_config_timezone": fields.String(description="App timezone setting from config"),
    "celery_timezone": fields.String(description="Celery timezone setting"),
    "enable_utc_in_celery": fields.Raw(description="Celery enable_utc flag or fallback status"),
    "warnings": fields.List(fields.String, description="Any timezone configuration issues"),
})

# =====================================================
# DIAGNOSTIC ENDPOINTS
# =====================================================

@debug_ns.route("/timezone")
class TimezoneDebugAPI(Resource):
    """Diagnostic endpoint to check timezone configuration and current time"""
    
    @debug_ns.marshal_with(timezone_info_model, code=200)
    def get(self):
        """Get system timezone info and current time in UTC/IST"""
        try:
            # Get system info
            system_tz = os.environ.get("TZ", "Not set")
            
            # Get current times
            utc_now = datetime.now(timezone.utc)
            ist_now = utc_now.astimezone(IST)
            system_now = datetime.now().strftime("%Y-%m-%d %H:%M:%S %Z")
            
            # Calculate offset
            offset_seconds = ist_now.utcoffset().total_seconds() - utc_now.utcoffset().total_seconds()
            offset_hours = offset_seconds / 3600
            
            # Get app config
            app_tz = current_app.config.get("TIMEZONE", "Not configured")
            
            # Get Celery config if available
            celery_tz = "Not configured"
            celery_enable_utc = None
            try:
                from celery_app.celery_factory import celery_app as celery_instance
                celery_tz = celery_instance.conf.get("timezone", "Not set")
                celery_enable_utc = celery_instance.conf.get("enable_utc", False)
            except Exception as e:
                logger.debug(f"Could not fetch Celery config: {e}")
            
            # Check for issues
            warnings = classify_timezone_warnings(
                system_tz=system_tz,
                app_tz=app_tz,
                celery_tz=celery_tz,
                celery_enable_utc=celery_enable_utc,
            )
            
            # Check if offset is roughly 5.5 hours (IST UTC offset)
            if abs(offset_hours - 5.5) > 0.1:
                warnings.append(f"⚠️ IST offset is {offset_hours} hours, expected ~5.5 hours")
            
            response = {
                "system_timezone": system_tz,
                "system_time": system_now,
                "utc_time": utc_now.strftime("%Y-%m-%d %H:%M:%S UTC"),
                "ist_time": ist_now.strftime("%Y-%m-%d %H:%M:%S IST"),
                "utc_offset_from_ist": f"{offset_hours:+.1f} hours",
                "app_config_timezone": app_tz,
                "celery_timezone": celery_tz,
                "enable_utc_in_celery": celery_enable_utc if celery_enable_utc is not None else "N/A",
                "warnings": warnings,
            }
            
            # Log the diagnostic
            logger.info(f"Timezone Diagnostic - System TZ: {system_tz}, App TZ: {app_tz}, Celery TZ: {celery_tz}")
            
            return response, 200
            
        except Exception as e:
            logger.error(f"Error in timezone diagnostic: {e}", exc_info=True)
            debug_ns.abort(500, f"Error fetching timezone info: {str(e)}")
