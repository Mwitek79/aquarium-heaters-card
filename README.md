# Aquarium Heaters Card

A Home Assistant dashboard card for aquarium controllers. Each tank shows its
water temperature, heater status, and preset temperature. An optional button
controls automatic heating and asks for confirmation before enabling it.

## Install with HACS

1. In HACS, open the menu and choose **Custom repositories**.
2. Paste this repository's GitHub URL and choose the **Dashboard** category.
3. Add the repository, open **Aquarium Heaters**, and select **Download**.
4. Reload the Home Assistant dashboard. Add a **Manual** card and paste the
   contents of [example-card.yaml](example-card.yaml).
5. Replace the example entity IDs with your own and add one entry per tank.
   Omit **automatic_heat** to hide the heat button for that tank.

For a manual installation, copy aquarium-heaters-card.js to the Home
Assistant configuration directory under www and register
/local/aquarium-heaters-card.js as a JavaScript module under dashboard
resources.

## Controller requirements

Each tank uses a temperature sensor, a status sensor, and a preset select that
already exist in Home Assistant. The card uses the options supplied by that
select. The optional switch enables or disables automatic heat. For the heat
button, supply a readable probe and use Off as the non-heating preset.
Setup lockout, probe checks, temperature limits, and switching must be enforced
on the aquarium controller. The card never drives a heater outlet directly.

For an ESPHome controller, pair it using the Home Assistant ESPHome integration
before configuring the card. Use a bench-tested controller and a heater with
its own thermostat.
