class AquariumHeatersCard extends HTMLElement {
  static getStubConfig() {
    return { type: "custom:aquarium-heaters-card", title: "Aquarium Heaters", tanks: [] };
  }

  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this.rows = [];
  }

  setConfig(config) {
    if (!Array.isArray(config.tanks)) throw new Error("Provide a tanks list.");
    const targets = new Set();
    for (const tank of config.tanks) {
      if (!tank?.name || !/^sensor\.[a-z0-9_]+$/.test(tank.temperature) ||
          !/^sensor\.[a-z0-9_]+$/.test(tank.status) ||
          !/^select\.[a-z0-9_]+$/.test(tank.target) ||
          (tank.automatic_heat && !/^switch\.[a-z0-9_]+$/.test(tank.automatic_heat))) {
        throw new Error("Each tank needs a name, temperature sensor, status sensor and preset select.");
      }
      if (targets.has(tank.target)) throw new Error("Each tank needs its own preset selector.");
      targets.add(tank.target);
    }

    this.rows = [];
    const card = document.createElement("ha-card");
    card.header = config.title ?? "Aquarium Heaters";
    const grid = document.createElement("div");
    grid.className = "tanks";
    if (!config.tanks.length) grid.textContent = "Add your tanks in the card configuration.";
    for (const tank of config.tanks) grid.append(this.createTank(tank));
    card.append(grid);

    const style = document.createElement("style");
    style.textContent = `
      .tanks { padding: 0 16px 16px; display: grid; gap: 12px;
               grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); }
      section { min-width: 0; padding: 12px; border: 1px solid var(--divider-color);
                border-radius: var(--ha-card-border-radius, 12px); }
      h3 { font-size: 1rem; margin: 0 0 8px; }
      .temperature { font-size: 1.45rem; font-weight: 600; }
      .status { color: var(--secondary-text-color); margin: 3px 0 12px; }
      label { display: grid; gap: 4px; }
      select, button { box-sizing: border-box; min-height: 42px; width: 100%;
                       font: inherit; color: var(--primary-text-color);
                       background: var(--card-background-color, Canvas);
                       border: 1px solid var(--divider-color); border-radius: 8px; padding: 6px; }
      button { margin-top: 8px; cursor: pointer; }
      :disabled { opacity: .55; cursor: default; }
      .error { color: var(--error-color, #b00020); margin-top: 6px; }
    `;
    this.shadowRoot.replaceChildren(style, card);
    this.refresh();
  }

  createTank(tank) {
    const section = document.createElement("section");
    const title = document.createElement("h3");
    title.textContent = tank.name;
    const temperature = document.createElement("div");
    temperature.className = "temperature";
    const status = document.createElement("div");
    status.className = "status";
    const label = document.createElement("label");
    label.textContent = "Temperature preset";
    const select = document.createElement("select");
    select.setAttribute("aria-label", `Temperature preset for ${tank.name}`);
    label.append(select);
    const error = document.createElement("div");
    error.className = "error";
    error.setAttribute("role", "status");

    const row = { tank, temperature, status, select, error, options: [], pending: false };
    select.addEventListener("change", () => {
      const option = select.value;
      if (this.state(tank.target)?.attributes?.options?.includes(option)) {
        void this.command(row, "select", "select_option", { entity_id: tank.target, option });
      } else {
        this.refresh();
      }
    });

    section.append(title, temperature, status, label);
    if (tank.automatic_heat) {
      const button = document.createElement("button");
      button.type = "button";
      button.addEventListener("click", () => {
        const mode = this.state(tank.automatic_heat)?.state;
        if (mode !== "on" && mode !== "off") return;
        if (mode === "off" && (!this.canEnable(row) ||
            !window.confirm(`Enable automatic heat for ${tank.name} at ${this.state(tank.target).state}?`))) return;
        void this.command(row, "switch", mode === "on" ? "turn_off" : "turn_on",
          { entity_id: tank.automatic_heat });
      });
      row.button = button;
      section.append(button);
    }
    section.append(error);
    this.rows.push(row);
    return section;
  }

  set hass(hass) {
    this.home = hass;
    this.refresh();
  }

  state(entityId) {
    const state = this.home?.states?.[entityId];
    return state && !["unknown", "unavailable"].includes(state.state) ? state : undefined;
  }

  canEnable(row) {
    const target = this.state(row.tank.target);
    const status = this.state(row.tank.status)?.state;
    return Boolean(this.state(row.tank.temperature) && target && target.state !== "Off" &&
      target.attributes.options?.includes(target.state) &&
      status && !/check probe|checking probe|high temperature|locked off/i.test(status));
  }

  refresh() {
    for (const row of this.rows) {
      const { tank, temperature, status, select, button } = row;
      const reading = this.state(tank.temperature);
      temperature.textContent = reading
        ? this.home.formatEntityState?.(reading) ??
          `${reading.state} ${reading.attributes.unit_of_measurement ?? ""}`.trim()
        : "—";
      status.textContent = this.state(tank.status)?.state ?? "Waiting for controller";
      const target = this.state(tank.target);
      const options = target?.attributes?.options;
      const values = Array.isArray(options) && options.includes(target.state)
        ? options : ["Unavailable"];
      if (JSON.stringify(values) !== JSON.stringify(row.options)) {
        select.replaceChildren(...values.map(value => new Option(value, value)));
        row.options = [...values];
      }
      select.value = target?.state ?? "Unavailable";
      select.disabled = row.pending || !values.includes(target?.state);
      if (button) {
        const mode = this.state(tank.automatic_heat)?.state;
        button.textContent = mode === "on" ? "Turn automatic heat off" : "Enable automatic heat";
        button.disabled = row.pending || (mode !== "on" && (mode !== "off" || !this.canEnable(row)));
      }
    }
  }

  async command(row, domain, action, data) {
    if (row.pending || !this.home) return;
    row.pending = true;
    row.error.textContent = "";
    this.refresh();
    try {
      await this.home.callService(domain, action, data);
    } catch {
      row.error.textContent = "Home Assistant could not save this change. Try again.";
    } finally {
      row.pending = false;
      this.refresh();
    }
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  getCardSize() {
    return Math.max(3, Math.ceil(this.rows.length / 2) * 3);
  }
}

if (!customElements.get("aquarium-heaters-card")) {
  customElements.define("aquarium-heaters-card", AquariumHeatersCard);
  window.customCards ??= [];
  window.customCards.push({
    type: "aquarium-heaters-card",
    name: "Aquarium Heaters",
    description: "Water temperatures, preset targets, and heater status for ESPHome tanks."
  });
}
