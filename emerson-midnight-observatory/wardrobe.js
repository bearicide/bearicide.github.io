"use strict";

const costumes = ["Hoodie", "Pants", "Dress", "Skirt"];
const hairColors = [
  ["Ink","#282039"],["Plum","#795190"],["Espresso","#513225"],
  ["Copper","#af593c"],["Silver","#bfb5d3"],["Teal","#317777"]
];
const eyeColors = [
  ["Violet","#a96aea"],["Amber","#d5953e"],["Hazel","#929150"],
  ["Mint","#53cda2"],["Blue","#62a8ea"],["Brown","#935737"]
];
const styles = ["Bob","Curls","Spikes"];
const skinTones = [["Fair","#efc5ad"],["Warm","#e8ab88"],["Tan","#b97654"],["Deep","#795045"]];
const lookDefaults = [{costume:0,hair:0,eyes:0,style:0,skin:0},{costume:3,hair:2,eyes:1,style:1,skin:2},{costume:1,hair:3,eyes:2,style:2,skin:1}];
const hairShapes = [
  ["M35 81Q25 22 70 16Q113 14 109 82L104 112L91 99H50L40 112Z",
   "M36 76Q24 30 51 20Q84 2 108 31L109 68L102 84L95 62Q88 58 82 48Q70 58 53 59L45 67L40 86Z"],
  ["M34 85Q20 77 31 56Q20 42 35 33Q30 13 53 15Q68 3 80 16Q109 4 110 31Q127 35 113 54Q128 70 111 83L113 106L96 104H47L31 109Z",
   "M35 74Q24 53 40 39Q35 22 55 22Q69 10 80 23Q97 12 104 29Q119 30 110 49L110 77L101 86L95 56Q85 62 74 50Q65 61 51 55L43 81Z"],
  ["M36 78Q27 35 49 21Q83 5 107 30L109 85L98 95H47Z",
   "M35 75L27 49L37 51L32 30L48 35L48 17L60 27L73 10L80 25L99 17L98 32L116 34L109 48L115 62L105 82L98 58L88 61L84 49L63 60L62 51L47 62L43 81Z"]
];
function validateLook(saved, index = 0) {
  const look = {...(lookDefaults[index] || lookDefaults[0])};
  for (const [key, choices] of [["costume", costumes], ["hair", hairColors], ["eyes", eyeColors], ["style", styles], ["skin", skinTones]]) {
    if (Number.isInteger(saved?.[key]) && choices[saved[key]]) look[key] = saved[key];
  }
  return look;
}
function costumePosition(index) {
  return (index % 2) * 100 + "% " + (index > 1 ? 100 : 0) + "%";
}
function avatarMarkup(look) {
  const hair = hairColors[look.hair][1];
  const eyes = eyeColors[look.eyes][1];
  const skin = skinTones[look.skin][1];
  const [back, fringe] = hairShapes[look.style];
  return `<span class="created-avatar" aria-hidden="true"><span class="outfit-layer" style="--tile:${costumePosition(look.costume)}"></span>
  <svg class="head-layer" viewBox="0 0 140 122" xmlns="http://www.w3.org/2000/svg">
  <g stroke="#191224" stroke-width="2" stroke-linejoin="round">
    <path fill="${hair}" d="${back}"/>
    <path class="avatar-neck" fill="${skin}" d="M61 97h18v17q-9 5-18 0z"/>
    <path fill="${skin}" d="M41 73Q33 69 34 79Q36 86 43 86m56-13Q107 69 106 79Q104 86 97 86"/>
    <path fill="${skin}" d="M40 55Q43 33 70 32Q98 32 100 60L99 82Q96 98 70 108Q45 100 41 82Z"/>
    <path fill="#fff4ea" d="M46 73q7-9 17 0q0 13-8 13q-7 0-9-13zm31 0q8-9 17 0q-2 13-9 13q-7 0-8-13z"/>
    <g stroke="none"><ellipse fill="${eyes}" cx="55" cy="77" rx="5.7" ry="7.6"/><ellipse fill="${eyes}" cx="85" cy="77" rx="5.7" ry="7.6"/>
    <g fill="#251834"><ellipse cx="55" cy="77" rx="2.6" ry="4.3"/><ellipse cx="85" cy="77" rx="2.6" ry="4.3"/></g>
    <g fill="#fff6e4"><circle cx="53" cy="74" r="1.8"/><circle cx="83" cy="74" r="1.8"/></g>
    <g fill="#b35c70" opacity=".4"><ellipse cx="48" cy="89" rx="5" ry="2"/><ellipse cx="92" cy="89" rx="5" ry="2"/></g></g>
    <path fill="none" stroke-linecap="round" d="M69 88l-1 2h2m-4 6q4 2 8 0"/>
    <path fill="${hair}" d="${fringe}"/>
    <path fill="none" stroke="#fff" opacity=".24" d="M43 45q13-21 37-20"/>
  </g></svg></span>`;
}

function setupWardrobeControls(getLook, onChange) {
  const groups = [
    ["costumes", "costume", costumes.map(name => [name])],
    ["hair-styles", "style", styles.map(name => [name])],
    ["skin-swatches", "skin", skinTones],
    ["hair-swatches", "hair", hairColors],
    ["eye-swatches", "eyes", eyeColors]
  ];
  const buttons = groups.map(([id, key, choices]) => choices.map(([name, color], index) => {
    const button = document.createElement("button");
    button.type = "button";
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    if (color) {
      icon.className = "swatch-dot";
      icon.style.backgroundColor = color;
    } else if (key === "costume") {
      icon.className = "costume-art";
      icon.style.setProperty("--tile", costumePosition(index));
    }
    if (icon.className) button.append(icon);
    button.append(name);
    button.onclick = () => onChange(key, index);
    document.getElementById(id).append(button);
    return button;
  }));
  return () => {
    const look = getLook();
    groups.forEach(([, key], group) => buttons[group].forEach((button, index) => {
      button.setAttribute("aria-pressed", index === look[key]);
    }));
  };
}
