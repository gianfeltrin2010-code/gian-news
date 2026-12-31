"""Endet mit 0, wenn der letzte KI-Lauf länger her ist als erlaubt. Damit springt er auch an, wenn GitHub den Zeitplan auslässt."""
import json, sys, time

try:
    age = (time.time() * 1000 - json.load(open(sys.argv[1]))["at"]) / 60000
except Exception:
    age = 1e9
sys.exit(0 if age > float(sys.argv[2]) and 3 <= time.gmtime().tm_hour <= 19 else 1)
