
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
  -webkit-tap-highlight-color: transparent;
}

html, body {
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #03050b;
  color: white;
  font-family: Arial, sans-serif;
  touch-action: none;
}

#game {
  width: 100%;
  height: 100%;
  position: relative;
  overflow: hidden;
  background: radial-gradient(circle at center, #101b2d, #03050b 75%);
}

canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  z-index: 1;
}

#topbar {
  position: absolute;
  z-index: 5;
  top: 0;
  left: 0;
  right: 0;
  padding: 22px 28px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: linear-gradient(#03050bdd, transparent);
  pointer-events: none;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-symbol {
  font-size: 35px;
  color: #54c9ff;
}

.brand h1 {
  font-size: 17px;
  letter-spacing: 3px;
}

.brand span {
  display: block;
  font-size: 8px;
  margin-top: 5px;
  color: #8199b3;
  letter-spacing: 2px;
}

.online {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 9px;
  letter-spacing: 1px;
  color: #a4b9cf;
}

.online i {
  width: 7px;
  height: 7px;
  background: #35e99b;
  border-radius: 50%;
  box-shadow: 0 0 10px #35e99b;
}

#planet-label {
  position: absolute;
  z-index: 4;
  top: 110px;
  left: 28px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  pointer-events: none;
}

#planet-label strong {
  font-size: 23px;
  letter-spacing: 5px;
}

#planet-label span {
  font-size: 9px;
  letter-spacing: 1px;
  color: #7895b5;
}

#weapon-panel {
  position: absolute;
  z-index: 6;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  width: min(690px, calc(100% - 24px));
  padding: 16px;
  border: 1px solid #526b8844;
  border-radius: 14px;
  background: linear-gradient(145deg, #101c2bee, #080e19f5);
  backdrop-filter: blur(18px);
  box-shadow: 0 15px 50px #0008;
}

.panel-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 13px;
  font-size: 9px;
  letter-spacing: 2px;
  color: #c7d8e9;
}

.panel-header span:last-child {
  color: #53caff;
  font-size: 8px;
}

.weapons {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 8px;
}

.weapon {
  border: 1px solid #40546d55;
  border-radius: 9px;
  background: #152235;
  color: #9cb1c9;
  min-width: 0;
  padding: 11px 2px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  transition: .2s;
}

.weapon span {
  font-size: 24px;
}

.weapon small {
  font-size: 8px;
  font-weight: bold;
  letter-spacing: .5px;
}

.weapon.active {
  color: white;
  border-color: #4cc9ff;
  background: #173b58;
  box-shadow: inset 0 0 15px #249cdb33, 0 0 12px #249cdb22;
}

.weapon:active {
  transform: scale(.94);
}

.panel-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  border-top: 1px solid #34455a55;
  margin-top: 13px;
  padding-top: 12px;
}

#weapon-description {
  font-size: 10px;
  color: #8da5bf;
}

#reset-button {
  padding: 9px 12px;
  border: 1px solid #536b87;
  border-radius: 6px;
  background: #1c2c41;
  color: #d6e7f9;
  font-size: 9px;
  letter-spacing: 1px;
  cursor: pointer;
  white-space: nowrap;
}

#reset-button:active {
  background: #315779;
}

#hint {
  position: absolute;
  z-index: 4;
  bottom: 183px;
  width: 100%;
  text-align: center;
  font-size: 9px;
  letter-spacing: 1.5px;
  color: #8ba6c3;
  pointer-events: none;
}

#notification {
  position: absolute;
  z-index: 8;
  top: 47%;
  left: 50%;
  transform: translate(-50%, -50%);
  padding: 12px 20px;
  border: 1px solid #3c9fdc;
  border-radius: 8px;
  background: #071626dd;
  color: white;
  font-size: 11px;
  letter-spacing: 1.5px;
  opacity: 0;
  pointer-events: none;
  transition: opacity .25s;
  white-space: nowrap;
  text-align: center;
}

#loading {
  position: absolute;
  z-index: 20;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 16px;
  background: #03050b;
  transition: opacity .8s;
}

.loading-title {
  font-size: 24px;
  font-weight: bold;
  letter-spacing: 5px;
  color: #75d5ff;
}

.loading-bar {
  width: 180px;
  height: 3px;
  background: #17283d;
  overflow: hidden;
}

.loading-bar div {
  width: 40%;
  height: 100%;
  background: #47c8ff;
  animation: load 1s infinite alternate;
}

#loading span {
  font-size: 9px;
  color: #718ba8;
  letter-spacing: 2px;
}

@keyframes load {
  from { transform: translateX(-100%); }
  to { transform: translateX(250%); }
}

@media(max-width: 600px) {
  #topbar {
    padding: 16px;
  }

  .brand-symbol {
    font-size: 27px;
  }

  .brand h1 {
    font-size: 13px;
  }

  .brand span {
    font-size: 7px;
  }

  .online {
    font-size: 7px;
  }

  #planet-label {
    top: 85px;
    left: 16px;
  }

  #planet-label strong {
    font-size: 19px;
  }

  #weapon-panel {
    bottom: 10px;
    padding: 12px 9px;
  }

  .weapon {
    padding: 10px 1px;
  }

  .weapon span {
    font-size: 21px;
  }

  .weapon small {
    font-size: 7px;
  }

  .panel-header {
    font-size: 8px;
  }

  #weapon-description {
    font-size: 8px;
  }

  #reset-button {
    font-size: 8px;
    padding: 8px;
  }

  #hint {
    bottom: 170px;
    font-size: 7px;
  }
}
