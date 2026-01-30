const TrackPowerState = {
  ON: 0,
  OFF: 1,
  IDLE: 2,
  SC: 3
};

const TrackPowerLabel = {
  0: "ON",
  1: "OFF",
  2: "IDLE",
  3: "SHORT CIRCUIT"
};

const locoDir = {
  FW: 0,  // Forward
  RV: 1,  // Reverse
  UN: 2,  // Undefined
};

const locoEnc = {
  LOCO_DCC_14: 0,
  LOCO_DCC_28: 1,
  LOCO_DCC_128: 2,
  LOCO_TRI_OLD: 3,
  LOCO_TRI_NEW: 4,
  LOCO_SX: 5,
  LOCO_NULL: 6
};

// Maximun function button
const MAX_FUN_NUM = 14;

const MAX_SWITCH_NUM_DCC = 9999;
const MAX_SWITCH_NUM_MM = 9999;

function loco_init_key() {
  // Return the init key
  const UINT32_MAX = 0xFFFFFFFF;
  return UINT32_MAX;
}

// Init the global variable
const uiState = {
  page: "null",                   // Actual page
  conn: false,                    // WebSocket connection
  trkStat: TrackPowerState.OFF,   // Power OFF
  loco: {
    key: loco_init_key(),         // Loco key
    addr: 0,                      // Loco address
    speed: 0,                     // Speed 0
    dir: locoDir.UN,              // Undefined loco direction
    func0: 0,                     // All funcions off
    func1: 0,                     //
    func2: 0,                     //
    func3: 0,                     //
    en: 0,                        // Loco enabled 1 -> yes
    enc: locoEnc.LOCO_DCC_128     // No encoding
  },
  switch: {
    start: 1,                     // First switch number
    status_dcc: Array(MAX_SWITCH_NUM_DCC)
      .fill(null)
      .map(() => ({
        en: 0,                    // Enabled
        dir: 0,                   // Direction
        pressed: 0,               // Internal check if button is pressed or not
      })),
    status_mm: Array(MAX_SWITCH_NUM_MM)
      .fill(null)
      .map(() => ({
        en: 0,                    // Enabled
        dir: 0,                   // Direction
        pressed: 0,               // Internal check if button is pressed or not
      }))
  },
  config: {
    locked: true,                 // Config page locked
    waitRespPWD: false,           // Wait for a password response
    badPwd: false,                // Bad password flag
    busy: false                   // Configuration busy
  }
}

// Define HTML references
// -------------- THROTTLE --------------
let trk_val;
let trk_btn;
let loco_num;
let loco_enc;
let loco_sel;
let loco_fn;
let speed_slider;
let speed_value;
let fw_button;
let stop_button;
let rv_button;
// -------------- SWITCH --------------
let switch_addr;
let switch_btn;
// -------------- CONFIGIFURATION LOCKED --------------
let config_lock_pswd;
let config_lock_btn;
// -------------- CONFIGIFURATION UNLOCKED --------------
let config_save_btn;
let config_exit_btn;

// Global ui update flag
var updatingUI = false;

// WebSocket connection TOKEN
const WS_TOKEN = "1234";

// Cache with all pages
const pageCache = {};

// Preload pages to reduce connections
function preloadPages(list) {
  list.forEach(name => {
    fetch("pages/" + name + ".html")
      .then(r => r.text())
      .then(html => {
        pageCache[name] = html;
        console.log("Preloaded:", name);
        // If the page is Home load as default
        if (name == "home") {
          // Load the default webpage
          loadPage("home");
          // update references
          updateHTMLref();
        }

      })
      .catch(() => console.warn("Errore preload:", name));
  });
}

// Update HTML references based on the page
function updateHTMLref() {
  // Set others to null
  setAllHTMLrefNULL();
  // Check the page
  switch (uiState.page) {
    // Throttle page
    case "throttle":
      // -------------- THROTTLE --------------
      trk_val = document.getElementById("trk-val");
      trk_btn = document.getElementById("trk-btn-b");
      loco_num = document.getElementById("selLocoIn");
      loco_enc = document.querySelectorAll('input[name="addr-encoding"]');
      loco_sel = document.getElementById("addr-sel-btn");
      loco_fn = document.querySelectorAll("button.funcF"); switch_btn
      speed_slider = document.getElementById('selSpeed');
      speed_value = document.getElementById('speed-value');
      fw_button = document.getElementById("speedBtnFW");
      stop_button = document.getElementById("speedBtnSTOP");
      rv_button = document.getElementById("speedBtnRV");
      // Set defaults
      updateUI();
      // Attach html events
      /* TRACK BUTTON MANAGEMENT */
      // Udpate on click
      trk_btn.addEventListener("click", function () {
        // Log
        console.log("Track button pressed");
        // Modify state
        if (uiState.trkStat == TrackPowerState.ON) {
          // ON -> OFF
          uiState.trkStat = TrackPowerState.OFF
        }
        else {
          // OFF -> ON
          uiState.trkStat = TrackPowerState.ON
        }
        // Send data
        ws.send(JSON.stringify({
          type: "trkStat",
          trk: TrackPowerLabel[uiState.trkStat] ?? "UNKNOWN",
        }));
        // Call the update funcion
        updateUI();
        // End
        return;
      });
      /* LOCO NUMBER MANAGEMENT */
      // Update on click
      loco_num.addEventListener("click", function () {
        // Call the reset function
        loco_reset(uiState.loco.enc);
        // Send key remove
        ws.send(JSON.stringify({
          type: "setLoco",
          addr: "remove"
        }));
        // Call the update funcion
        updateUI();
        // End
        return;
      });
      /* LOCO ENCODING MANAGAMENT */
      loco_enc.forEach(radio => {
        radio.addEventListener("change", function () {
          // Get the encoding
          const enc = document.querySelector('input[name="addr-encoding"]:checked')?.value;
          switch (enc) {
            case "dcc14":
              uiState.loco.enc = locoEnc.LOCO_DCC_14;
              // End
              break;
            case "dcc28":
              uiState.loco.enc = locoEnc.LOCO_DCC_28;
              // End
              break;
            case "dcc128":
              uiState.loco.enc = locoEnc.LOCO_DCC_128;
              // End
              break;
            case "mmOld":
              uiState.loco.enc = locoEnc.LOCO_TRI_OLD;
              // End
              break;
            case "mmNew":
              uiState.loco.enc = locoEnc.LOCO_TRI_NEW;
              // End
              break;
            case "sx":
              uiState.loco.enc = locoEnc.LOCO_SX;
              // End
              break;
            default:
              uiState.loco.enc = locoEnc.NULL;
              // End
              break;
          }
          // Reset the loco, force the encode
          loco_reset(uiState.loco.enc);
          // Send key remove
          ws.send(JSON.stringify({
            type: "setLoco",
            addr: "remove"
          }));
          // Call the update funcion
          updateUI();
          // End
          return;
        });
      });
      /* LOCO BUTTON SELECTOR MANAGEMENT */
      // Update on click
      loco_sel.addEventListener("click", function () {
        // Get the address
        uiState.loco.addr = get_loco();
        // Check
        if (uiState.loco.addr == 0 || uiState.loco.enc == locoEnc.LOCO_NULL) {
          // Exit
          return;
        }
        // Set the flag
        uiState.loco.en = 1;
        // Send address to get the key
        ws.send(JSON.stringify({
          type: "setLoco",
          addr: uiState.loco.addr,
          enc: uiState.loco.enc,
        }));
        // Call the update funcion
        updateUI();
        // End
        return;
      });
      /* FUNCTIONS BUTTON MANAGAMENT */
      loco_fn.forEach(btn => {
        btn.addEventListener("click", function () {
          // Check if I have a key
          if (uiState.loco.key == loco_init_key()) {
            // End
            return;
          }
          // Log
          console.log("Function pressed: ", btn.id);
          // Get the function number
          const num = btn.id.replace("funcF", "");
          // Get the mask
          const mask = ~(1 << num);
          // Get the not bit value
          const nbit = (~(uiState.loco.func0 >> num)) & 0b1;
          // Clear the bit
          uiState.loco.func0 &= mask;
          // Add the bit
          uiState.loco.func0 |= (nbit << num);
          // Send to the centrale
          ws.send(JSON.stringify({
            type: "loco",
            key: uiState.loco.key,
            func0: uiState.loco.func0,
          }));
          // Call the update funcion
          updateUI();
          // End
          return;
        });
      });
      /* SPEED SLIDER MANAGEMENT */
      // Update value on input
      speed_slider.addEventListener('input', function () {
        // Get locomotive address
        let loco_addr = get_loco();
        // Check if 0
        if (loco_addr == 0) {
          // Log 
          console.log("No loco selected");
          // Set value to 0
          speed_value.textContent = 0;
          this.value = 0;
          // End
          return;
        }
        // Update the ui
        uiState.loco.speed = this.value;
        // Send with that loco
        ws.send(JSON.stringify({
          type: "loco",
          key: uiState.loco.key,
          speed: uiState.loco.speed
        }));
        // Call the update funcion
        updateUI();
        // End
        return;
      });
      /* FORWARD BUTTON MANAGEMENT */
      // Udpate on click
      fw_button.addEventListener("click", function () {
        // Log
        console.log("Forward button pressed");
        // Get locomotive address
        let loco_addr = get_loco();
        // Check if 0
        if (loco_addr == 0) {
          // Log 
          console.log("No loco selected");
          // End
          return;
        }
        // Modify
        uiState.loco.dir = locoDir.FW;
        // Send data
        ws.send(JSON.stringify({
          type: "loco",
          key: uiState.loco.key,
          dir: uiState.loco.dir
        }));
        // Call the update funcion
        updateUI();
        // End
        return;
      });
      /* REVERSE BUTTON MANAGEMENT */
      // Udpate on click
      rv_button.addEventListener("click", function () {
        // Log
        console.log("Reverse button pressed");
        // Get locomotive address
        let loco_addr = get_loco();
        // Check if 0
        if (loco_addr == 0) {
          // Log 
          console.log("No loco selected");
          // End
          return;
        }
        // Modify
        uiState.loco.dir = locoDir.RV;
        // Send data
        ws.send(JSON.stringify({
          type: "loco",
          key: uiState.loco.key,
          dir: uiState.loco.dir
        }));
        // Call the update funcion
        updateUI();
        // End
        return;
      });
      // End
      break;

    // Switch page
    case "switch":
      // -------------- SWITCH --------------
      switch_addr = document.getElementById("switch_addr_in");
      switch_btn = document.querySelectorAll(".switch-led");
      // Set defaults
      updateUI();
      // Attach html events
      /* SWITCH ADDRESS INPUT MANAGEMENT */
      switch_addr.addEventListener("input", () => {
        // Load the value
        const switch_in_val = parseInt(switch_addr.value, 10);
        // Check if is a Number
        if (Number.isNaN(switch_in_val)) {
          // Log error
          console.error("Address value error");
          // Set the default value
          switch_addr.value = 1;
          uiState.switch.start = 1;
          // Call the update funcion
          updateUI();
          // End
          return;
        }
        // Check the lower limit
        if (switch_in_val < 1) {
          // Log error
          console.error("Address value too small");
          // Rewrite the value
          switch_addr.value = 1;
          // Set in the UI
          uiState.switch.start = 1;
          // Call the update funcion
          updateUI();
          // End
          return;
        }
        // Check the upper limit
        if (switch_in_val > (MAX_SWITCH_NUM_DCC - 16)) {
          // Log error
          console.error("Address value too big");
          // Rewrite the value
          switch_addr.value = MAX_SWITCH_NUM_DCC - 16;
          // Set in the UI
          uiState.switch.start = MAX_SWITCH_NUM_DCC - 16;
          // Call the update funcion
          updateUI();
          // End
          return;
        }
        // Log
        console.log("New value:", switch_in_val);
        // Set in the UI
        uiState.switch.start = switch_in_val;
        // Send request
        ws.send(JSON.stringify({
          type: "setSwitch",
          enc: "dcc",
          addr: switch_in_val
        }));
        // Call the update funcion
        updateUI();
        // End
        return;
      });
      /* SWITCH BUTTON MANAGAMENT */
      switch_btn.forEach(swBtn => {
        // Update on click
        swBtn.addEventListener("pointerdown", function () {
          // Get the function number
          const swNumMatch = swBtn.id.match(/\d+/);
          // Check if valid
          if (!swNumMatch) {
            // Log errror
            console.error("Unexpected number value");
            // End
            return;
          }
          // Get the value
          const swNum = parseInt(swNumMatch[0], 10);
          // Get the direction
          const swDirMatch = swBtn.id.match(/[GR]$/);
          // Check if valid
          if (!swDirMatch) {
            // Log error
            console.error("Unexpected direction value");
            // End
            return;
          }
          // Get the value
          const swDir = swDirMatch[0].toUpperCase();
          // Log
          console.log("Switch pressed:", (uiState.switch.start + swNum - 1), "direction:", swDir);
          // Get the initial switch pointer
          const swPtr = uiState.switch.start + swNum - 2;
          // Set the value
          uiState.switch.status_dcc[swPtr].en = 1;
          uiState.switch.status_dcc[swPtr].dir = (swDir == "G") ? 1 : 0;
          // Flag as pressed
          uiState.switch.status_dcc[swPtr].pressed = 1;
          // Send data
          ws.send(JSON.stringify({
            type: "switch",
            enc: "dcc",
            addr: swPtr,
            en: uiState.switch.status_dcc[swPtr].en,
            dir: uiState.switch.status_dcc[swPtr].dir
          }));
          // Call the update funcion
          updateUI();
          // End
          return;
        });
        // Update on relase
        const relaseSw = () => {
          // Get the function number
          const swNumMatch = swBtn.id.match(/\d+/);
          // Check if valid
          if (!swNumMatch) {
            // Log errror
            console.error("Unexpected number value");
            // End
            return;
          }
          // Get the value
          const swNum = parseInt(swNumMatch[0], 10);
          // Get the direction
          const swDirMatch = swBtn.id.match(/[GR]$/);
          // Check if valid
          if (!swDirMatch) {
            // Log error
            console.error("Unexpected direction value");
            // End
            return;
          }
          // Get the value
          const swDir = swDirMatch[0].toUpperCase();
          // Get the initial switch pointer
          const swPtr = uiState.switch.start + swNum - 2;
          // Check if it was activated
          if (uiState.switch.status_dcc[swPtr].pressed == 0) {
            // If no exit
            return;
          }
          // Log
          console.log("Switch relased:", (uiState.switch.start + swNum - 1), "direction:", swDir);
          // Set the value
          uiState.switch.status_dcc[swPtr].en = 0;
          uiState.switch.status_dcc[swPtr].dir = (swDir == "G") ? 1 : 0;
          // Remove the flag
          uiState.switch.status_dcc[swPtr].pressed = 0;
          // Send data
          ws.send(JSON.stringify({
            type: "switch",
            enc: "dcc",
            addr: swPtr,
            en: uiState.switch.status_dcc[swPtr].en,
            dir: uiState.switch.status_dcc[swPtr].dir
          }));
          // Call the update funcion
          updateUI();
          // End
          return;
        }
        swBtn.addEventListener("pointerup", relaseSw);
        swBtn.addEventListener("pointerleave", relaseSw);
        swBtn.addEventListener("pointercancel", relaseSw);
      });
      // End
      break;

    // Configuration page
    case "configuration":
      // -------------- CONFIGIFURATION LOCKED --------------
      config_lock_pswd = document.getElementById("cfg_pswd");
      config_lock_btn = document.getElementById("cfg-unlock-btn");
      // Set defaults
      updateUI();
      // Attach html events
      /* SWITCH ADDRESS INPUT MANAGEMENT */
      config_lock_btn.addEventListener("click", () => {
        // Flag to sending password
        uiState.config.waitRespPWD = true;
        // Send request
        ws.send(JSON.stringify({
          type: "password",
          pwd: config_lock_pswd.value
        }));
        // Call the update funcion
        updateUI();
        // End
        return;
      });
      // End
      break;

    // Configuration unlocked page
    case "configurationUnlocked":
      // -------------- CONFIGIFURATION UNLOCKED --------------
      config_save_btn = document.getElementById("cfg-save");
      config_exit_btn = document.getElementById("cfg-exit");
      // Set defaults
      updateUI();
      // Attach html events
      /* SAVE BUTTON MANAGEMENT */
      config_save_btn.addEventListener("click", () => {
        // Send request
        // Call the update funcion
        updateUI();
        // End
        return;
      });
      /* EXIT BUTTON MANAGEMENT */
      config_exit_btn.addEventListener("click", () => {
        // Set configuration locked
        uiState.config.locked = true;
        // Set the login page
        loadPage("configuration");
        // Send request
        ws.send(JSON.stringify({
          type: "cfg_exit",
        }));
        // Call the update funcion
        updateUI();
        // End
        return;
      });
      // End
      break;
  }
  // End
  return;
}

function setAllHTMLrefNULL() {
  // -------------- THROTTLE --------------
  trk_val = null;
  trk_btn = null;
  loco_num = null;
  loco_enc = null;
  loco_sel = null;
  loco_fn = null;
  speed_slider = null;
  speed_value = null;
  fw_button = null;
  stop_button = null;
  rv_button = null;
  // -------------- SWITCH --------------
  switch_addr = null;
  switch_panel = null;
  // -------------- CONFIGIFURATION LOCKED --------------
  config_lock_pswd = null;
  config_lock_btn = null;
  // -------------- CONFIGIFURATION UNLOCKED --------------
  config_save_btn = null;
  config_exit_btn = null;
  // End
  return;
}

// -------------- THROTTLE UI --------------
function updateThrottleUI() {
  // ---------------- TRACK ----------------
  // Apply the label based on the recived value
  trk_val.innerHTML = TrackPowerLabel[uiState.trkStat] ?? "UNKNOWN";
  if (uiState.trkStat == TrackPowerState.ON) {
    // STOP
    trk_btn.style.backgroundColor = "#f11e0f";
    trk_btn.innerHTML = "STOP";
  } else {
    // GO
    trk_btn.style.backgroundColor = "#2ecc71";
    trk_btn.innerHTML = "GO";
  }
  // ---------------- LOCO SELECTED ----------------
  if (uiState.loco.en == 0) {
    // Chage text
    loco_sel.innerHTML = "SELECT";
  }
  else {
    // Chage text
    loco_sel.innerHTML = "SELECTED";
  }
  // ---------------- LOCO ADDRES ----------------
  // I need that in case I changed the document
  loco_num.value = uiState.loco.addr;
  // ---------------- LOCO SPEED ----------------
  // Set the max value
  switch (uiState.loco.enc) {
    case locoEnc.LOCO_DCC_14:
      speed_slider.max = 14;
      // End
      break;
    case locoEnc.LOCO_DCC_28:
      speed_slider.max = 28;
      // End
      break;
    case locoEnc.LOCO_DCC_128:
      speed_slider.max = 128;
      // End
      break;
    case locoEnc.LOCO_TRI_OLD:
      speed_slider.max = 14;
      // End
      break;
    case locoEnc.LOCO_TRI_NEW:
      speed_slider.max = 27;
      // End
      break;
    case locoEnc.LOCO_SX:
      speed_slider.max = 100;
      // End
      break;
    default:
      speed_slider.max = 100;
      // End
      break;
  }
  // Set the other values
  speed_slider.min = 0;
  speed_slider.step = 1;
  // Set speed in the slider, catch the idle <0
  if (uiState.loco.speed < 0) {
    speed_value.textContent = 0;
    speed_slider.value = 0;
  }
  else {
    // Limit the value to the max of the slider
    speed_value.textContent = Math.min(uiState.loco.speed, speed_slider.max);
    speed_slider.value = Math.min(uiState.loco.speed, speed_slider.max);
  }
  // ---------------- LOCO DIRECTION ----------------
  // Set button 
  if (uiState.loco.dir == locoDir.FW) {
    // Set FW
    fw_button.style.borderRightColor = "lightgreen";
    rv_button.style.borderLeftColor = "darkgreen";
  }
  else if (uiState.loco.dir == locoDir.RV) {
    // Set RV
    fw_button.style.borderRightColor = "darkgreen";
    rv_button.style.borderLeftColor = "lightgreen";
  }
  else {
    // Set nothing
    fw_button.style.borderRightColor = "darkgreen";
    rv_button.style.borderLeftColor = "darkgreen";
  }
  // ---------------- LOCO STOP ----------------
  // Check the speed
  if (uiState.loco.speed == 0) {
    // STOP
    stop_button.style.backgroundColor = "red";
    stop_button.style.animation = "none";
  } else if (uiState.loco.speed == -1) {
    // IDLE
    stop_button.style.animation = "blinkSTOP 1s infinite";
  }
  else {
    // RUN
    stop_button.style.backgroundColor = "darkred";
    stop_button.style.animation = "none";
  }
  // ---------------- LOCO FUNCTIONS ----------------
  // Cycle
  for (let i = 0; i <= MAX_FUN_NUM; i++) {
    // Get the button HTML reference
    let btn = document.getElementById("funcF" + i);
    // Get the state
    let state = (uiState.loco.func0 >> i) & 0b1;
    // Set
    if (state == 0) {
      // Set active
      btn.style.borderColor = "black";
    }
    else {
      // Set active
      btn.style.borderColor = "#29ff0c";
    }
  }
  // End
  return;
}

function updateSwitchUI() {
  // Get the start pointer
  let swPtr = uiState.switch.start - 1;
  // Set the colours of the switchs
  for (let i = 1; i < 17; i++, swPtr++) {
    // Set the value
    const swGid = document.getElementById(`switch-led-${i}G`);
    const swRid = document.getElementById(`switch-led-${i}R`);
    const swTid = document.getElementById(`switch-txt-${i}`);
    // Update the LED on/off value
    if (uiState.switch.status_dcc[swPtr].dir == 1) {
      swGid.classList.add("onGreen");
      swRid.classList.remove("onRed");
    }
    else {
      swGid.classList.remove("onGreen");
      swRid.classList.add("onRed");
    }
    // Update the LED en value
    if (uiState.switch.status_dcc[swPtr].en == 1) {
      // Check if green or red
      if (uiState.switch.status_dcc[swPtr].dir == 1) {
        // Green star
        swGid.classList.add("pressed");
        swRid.classList.remove("pressed");
      }
      else {
        // Red start
        swGid.classList.remove("pressed");
        swRid.classList.add("pressed");
      }
    }
    else {
      // No star
      swGid.classList.remove("pressed");
      swRid.classList.remove("pressed");
    }
    // Update the switch numbers
    swTid.innerHTML = swPtr + 1;
  }
  // End
  return;
}

function updateConfigurationUI() {
  // Check if password is bad
  if (uiState.config.waitRespPWD == true) {
    // Remove the error effect
    config_lock_pswd.classList.remove("input-err");
  }
  else {
    // Check if password is uncorrected
    if (uiState.config.badPwd == true) {
      // Add the error effect
      config_lock_pswd.classList.add("input-err");
    }
    else {
      // No red effect
      config_lock_pswd.classList.remove("input-err");
    }
  }
  // End
  return;
}

function updateConfigurationUnlockedUI() {
  // End
  return;
}

// Dinamic page
function loadPage(pageName) {
  // Check if the page is present
  if (pageCache[pageName]) {
    // Check if is the configuration page
    if (pageName == "configuration") {
      // Check if is unlocked
      if (uiState.config.locked == false) {
        // Set the page
        pageName = "configurationUnlocked";
      }
    }
    // Get the page from the cached pages
    document.getElementById("contenuto").innerHTML = pageCache[pageName];
    // Update the page
    uiState.page = pageName;
    // Update references
    updateHTMLref();
    // Update the ui
    requestAnimationFrame(() => updateUI());
  }
  // End
  return;
}

// Open the connection
const ws = new WebSocket(
  "ws://" + location.host + "/ws?token=" + encodeURIComponent(WS_TOKEN)
);
// Connection callback
ws.onopen = () => {
  // Log
  console.log("Connected to the server with WebSocket");
  // Set the flag
  uiState.conn = true;
  // End
  return;
};
// Error callback, close connection
ws.onerror = () => {
  // Log
  console.error("Connection closed");
  // Close connection
  ws.close();
  // Set the flag
  uiState.conn = false;
  // End
  return;
};
// Reciver Callback
ws.onmessage = e => {
  // Init the message varible
  let msg;
  // Check if JSON data is ok
  try {
    msg = JSON.parse(e.data);
  } catch {
    console.error("WS non JSON:", e.data);
    return;
  }
  // Check data
  switch (msg.type) {
    // Track update
    case "trkUpd":
      // Update the value
      uiState.trkStat = msg.trk;
      // End
      break;

    // Loco update
    case "locoUpd":
      // Check if key is present
      if (msg.key !== undefined) {
        // Udpate key
        uiState.loco.key = msg.key;
        // Check if there is the speed
        if (msg.speed !== undefined) {
          // Update speed
          uiState.loco.speed = msg.speed;
        }
        // Check if there is the speed
        if (msg.dir !== undefined) {
          // Check 
          if (msg.dir == 0) {
            // Update speed
            uiState.loco.dir = locoDir.FW;
          }
          else if (msg.dir == 1) {
            // Update speed
            uiState.loco.dir = locoDir.RV;
          }
          else {
            // Update speed
            uiState.loco.dir = locoDir.UN;
          }
        }
        // Check if there is the funcion group 0
        if (msg.func0 !== undefined) {
          // Set the value
          uiState.loco.func0 = msg.func0;
        }
        // Check if there is the funcion group 1
        if (msg.func1 !== undefined) {
          // Set the value
          uiState.loco.func1 = msg.func1;
        }
        // Check if there is the funcion group 2
        if (msg.func2 !== undefined) {
          // Set the value
          uiState.loco.func2 = msg.func2;
        }
        // Check if there is the funcion group 3
        if (msg.func3 !== undefined) {
          // Set the value
          uiState.loco.func2 = msg.func3;
        }
      }
      else {
        // Log error
        console.error("No key recived");
      }
      // End
      break;

    // Switch update
    case "switchUpd":
      // Check if address is present
      if (msg.addr == undefined || msg.enc == undefined || msg.dir == undefined || msg.en == undefined) {
        // Log error
        console.error("Missing keys in switchUpd");
        // End
        break;
      }
      // Get values
      let swPtr = parseInt(msg.addr, 10);
      let swDir = parseInt(msg.dir, 10);
      let swEn = parseInt(msg.en, 10);
      // Apply
      for (let i = 0; i < 16; i++) {
        uiState.switch.status_dcc[swPtr + i - 1].en = (swEn >> i) & 0x1;
        uiState.switch.status_dcc[swPtr + i - 1].dir = (swDir >> i) & 0x1;
      }
      // End
      break;

    // Single switch update
    case "switchS":
      // Check if address is present
      ws_rec_switchS(msg);
      // End
      break;

    // Password check response
    case "pwdRespRes":
      // Check 
      ws_rec_pwdRespRes(msg);
      // End
      break;

    default:
      // Log warning
      console.warn("Tipo WS sconosciuto:", msg.type);
      // End
      break;
  }
  // Update interface
  updateUI();
  // End
  return;
};

function ws_rec_switchS(msg) {
  // Check if address is present
  if (msg.addr == undefined || msg.enc == undefined || msg.dir == undefined || msg.en == undefined) {
    // Log error
    console.error("Missing keys in switchUpd");
    // End
    return;
  }
  // Get values
  let swPtr = parseInt(msg.addr, 10);
  let swDir = parseInt(msg.dir, 10);
  let swEn = parseInt(msg.en, 10);
  // Apply
  uiState.switch.status_dcc[swPtr].en = swEn & 0x1;
  uiState.switch.status_dcc[swPtr].dir = swDir & 0x1;
  // End
  return;
}

function ws_rec_pwdRespRes(msg) {
  // Check if respose is present
  if (msg.pwdOk == undefined) {
    // Log error
    console.error("Missing response key");
    // End
    return;
  }
  // Clear the wait flag
  uiState.config.waitRespPWD = false;
  // Check if is valid
  switch (parseInt(msg.pwdOk, 10)) {

    // Passowrd ok, login successiful
    case 1:
      // Log
      console.log("Password ok");
      // Password ok unlock
      uiState.config.locked = false;
      // Reset bad password state
      uiState.config.badPwd = false;
      // Reset the busy state
      uiState.config.busy = false;
      // Call the new page
      loadPage("configurationUnlocked");
      // End
      break;

    // Configuration already busy from an other client
    case -1:
      // Log
      console.warn("Configuration busy from an other client");
      // Password lock
      uiState.config.locked = true;
      // Reset bad password state
      uiState.config.badPwd = false;
      // Set the busy state
      uiState.config.busy = true;
      // End
      break;

    // Other states, password uncorrect
    default:
      // Log
      console.warn("Wrong password");
      // Password lock
      uiState.config.locked = true;
      // Set bad password state
      uiState.config.badPwd = true;
      // Reset the busy state
      uiState.config.busy = false;
      // End
      break;
  }
  // End
  return;
}

// Wait to the page to load
document.addEventListener("DOMContentLoaded", () => {
  // Log
  console.log("Document loaded");
  // Preload pages
  preloadPages(["home", "throttle", "switch", "sensor", "configuration", "configurationUnlocked"]);
  // End
  return;
});

function get_loco() {
  // Get loco address
  let loco_addr = parseInt(loco_num.value);
  // Check
  if (Number.isNaN(loco_addr)) {
    // Log
    console.log("Invalid loco address");
    // Error
    return 0;
  }
  // Return the correct value
  return loco_addr;
}

function loco_reset(enc) {
  // Clear the address
  uiState.loco.addr = 0;
  // Reset the flag
  uiState.loco.en = 0;
  // Reset the key
  uiState.loco.key = loco_init_key();
  // Clear the speed
  uiState.loco.speed = 0;
  // Clear the protocol
  uiState.loco.enc = enc;
  // Clear the direction
  uiState.loco.dir = locoDir.UN;
  // Clear the functions
  uiState.loco.func0 = 0;
  uiState.loco.func1 = 0;
  uiState.loco.func2 = 0;
  uiState.loco.func3 = 0;
  // End
  return;
}

// Style funcions
function updateUI() {
  // Check if there is another update 
  if (updatingUI == true) {
    // End
    return;
  }
  // Set the flag
  updatingUI = true;
  // Check wich page I am
  switch (uiState.page) {

    // Throttle page
    case "throttle":
      // Update the throttle ui
      updateThrottleUI();
      // End
      break;

    // Switch page
    case "switch":
      // Update the switch ui
      updateSwitchUI();
      // End
      break;

    // Configuration locked page
    case "configuration":
      // Update the configuration ui
      updateConfigurationUI();
      // End
      break;

    // Configuration unlocked page
    case "configurationUnlocked":
      // Update the configuration ui
      updateConfigurationUnlockedUI();
      // End
      break;
  }
  // Clear the flag
  updatingUI = false;
  // End
  return;
}