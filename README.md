# Trainingsmanager Vuejs

[![Quality Assurance](https://github.com/mastercad/trainingsmanager-vuejs/actions/workflows/quality_assurance.yaml/badge.svg)](https://github.com/mastercad/trainingsmanager-vuejs/actions/workflows/quality_assurance.yaml) [![codecov](https://codecov.io/gh/mastercad/trainingsmanager-vuejs/branch/master/graph/badge.svg?token=3BVUEULMJZ)](https://codecov.io/gh/mastercad/trainingsmanager-vuejs)

![codecov diagram](https://codecov.io/gh/mastercad/trainingsmanager-vuejs/branch/master/graphs/sunburst.svg?token=3BVUEULMJZ)


## Anmeldung mit Google und Kaderblick

Beim Release liest der Trainingsmanager `SSO_GOOGLE_CLIENT_ID` und `SSO_GOOGLE_CLIENT_SECRET` aus der geschützten Serverkonfiguration. Beim Google-Client muss `https://trainingsmanager.org/api/auth/google/callback` als Weiterleitungs-URI eingetragen sein.

Für einen lokalen Test festlegen, welche Kaderblick-Instanz der Browser öffnet (`KADERBLICK_SSO_ORIGIN`) und welche Adresse der PHP-Container für den Austausch erreicht (`KADERBLICK_SSO_EXCHANGE_ORIGIN`). Die zweite Adresse verwendet denselben Kaderblick-Backendstand und dieselbe Sitzungskonfiguration wie die Browserinstanz. Auf dieser Kaderblick-Instanz beim Frontend-Start `VITE_TRAININGS_MANAGER_SSO_ORIGIN` auf den lokalen Trainingsmanager setzen und im Trainingsmanager `KADERBLICK_SSO_ENABLED=1` konfigurieren. Mit `docker compose -f docker-compose.yml -f docker-compose.sso.local.yml up -d php-fpm` nutzt der Trainingsmanager das lokale Kaderblick-Docker-Netz für den Austausch. Bei einer abweichenden Kaderblick-Compose-Instanz lässt sich der Netzwerkname über `KADERBLICK_LOCAL_NETWORK` setzen. Der produktive Trainingsmanager verwendet die Kaderblick-Live-Instanz.
