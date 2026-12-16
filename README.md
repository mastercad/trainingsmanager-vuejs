# Trainingsmanager Vuejs

[![Quality Assurance](https://github.com/mastercad/trainingsmanager-vuejs/actions/workflows/quality_assurance.yaml/badge.svg)](https://github.com/mastercad/trainingsmanager-vuejs/actions/workflows/quality_assurance.yaml) [![codecov](https://codecov.io/gh/mastercad/trainingsmanager-vuejs/branch/master/graph/badge.svg?token=3BVUEULMJZ)](https://codecov.io/gh/mastercad/trainingsmanager-vuejs)

![codecov diagram](https://codecov.io/gh/mastercad/trainingsmanager-vuejs/branch/master/graphs/sunburst.svg?token=3BVUEULMJZ)


## Anmeldung mit Google und Kaderblick

Beim Release liest der Trainingsmanager `SSO_GOOGLE_CLIENT_ID` und `SSO_GOOGLE_CLIENT_SECRET` aus der geschützten Serverkonfiguration. Beim Google-Client muss `https://trainingsmanager.org/api/auth/google/callback` als Weiterleitungs-URI eingetragen sein.

Für lokale Tests muss Kaderblicks Vite-Frontend die Rücksprungadresse beim Start erhalten. Im Kaderblick-Verzeichnis `frontend/` den Entwicklungsserver so starten:

```sh
VITE_TRAININGS_MANAGER_SSO_ORIGIN=http://localhost:58000 npm run dev -- --host localhost --port 5173 --strictPort
```

Im Trainingsmanager-Verzeichnis bindet `docker compose -f docker-compose.yml -f docker-compose.sso.local.yml up -d php-fpm` den PHP-Dienst an Kaderblicks Docker-Netz und aktiviert die Anmeldung. Der Browser öffnet standardmäßig `http://localhost:5173`, der PHP-Dienst verwendet `http://api` im gemeinsamen Netz. Bei abweichendem Vite-Port `KADERBLICK_SSO_ORIGIN` entsprechend setzen. Ein abweichender Docker-Netzname lässt sich über `KADERBLICK_LOCAL_NETWORK` setzen. Der produktive Trainingsmanager verwendet die Kaderblick-Live-Instanz.
