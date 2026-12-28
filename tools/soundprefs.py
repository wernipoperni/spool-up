"""A Firefox of its own for tests: no sound, no questions, nothing sent anywhere."""
FIREFOX = r"C:\Program Files\Mozilla Firefox\firefox.exe"
PREFS = {"media.autoplay.default": 0, "media.volume_scale": '"0.0"', "browser.shell.checkDefaultBrowser": "false", "datareporting.policy.dataSubmissionEnabled": "false",
         "toolkit.telemetry.enabled": "false", "app.update.enabled": "false", "browser.aboutwelcome.enabled": "false"}
