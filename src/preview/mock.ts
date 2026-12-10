// A small stand-in for Discord's window. It uses the same class-name beginnings
// (guilds_, sidebarList_, chatContent_ ...) and the same colour variables as Discord,
// so a generated theme styles it exactly the way it styles the real app.

const svg = (body: string, w = 64, h = 64) =>
    `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}`;

const avatar = (a: string, b: string, letter: string) =>
    svg(`<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><text x="32" y="41" font-family="Segoe UI, sans-serif" font-size="26" font-weight="700" fill="white" text-anchor="middle">${letter}</text>`);

const serverIcon = (a: string, b: string, shape: string) =>
    svg(`<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/>${shape}`);

const PICTURE = svg(
    `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb36b"/><stop offset="0.55" stop-color="#ff6b8b"/><stop offset="1" stop-color="#5a3fd1"/></linearGradient></defs>
    <rect width="400" height="225" fill="url(#s)"/><circle cx="290" cy="92" r="34" fill="#fff4d6" opacity="0.9"/>
    <path d="M0 170 L90 110 L160 150 L250 90 L400 170 L400 225 L0 225Z" fill="#2a1d4f"/><path d="M0 195 L120 150 L230 190 L320 160 L400 190 L400 225 L0 225Z" fill="#170f2e"/>`,
    400, 225
);

const PEOPLE = [
    { name: "Nova", color: "#b48cff", a: avatar("#8b5cf6", "#ec4899", "N"), status: "online" },
    { name: "Kai", color: "#6ad3ff", a: avatar("#06b6d4", "#3b82f6", "K"), status: "online" },
    { name: "Mira", color: "#ffb86b", a: avatar("#f59e0b", "#ef4444", "M"), status: "idle" },
    { name: "Juno", color: "#7ef0a8", a: avatar("#10b981", "#84cc16", "J"), status: "dnd" },
    { name: "Rex", color: "#ff8fa3", a: avatar("#f43f5e", "#a855f7", "R"), status: "online" },
    { name: "Ivy", color: "#d6e2ff", a: avatar("#64748b", "#0ea5e9", "I"), status: "offline" }
];

export const ME = { name: "You", a: avatar("#7c5cff", "#22d3ee", "Y") };

const SERVERS = [
    { name: "Theme Forge", icon: serverIcon("#7c5cff", "#ff5ca8", `<path d="M20 22h24v6H35v18h-6V28h-9z" fill="white"/>`) },
    { name: "Night Owls", icon: serverIcon("#1e3a8a", "#0ea5e9", `<circle cx="32" cy="32" r="13" fill="#fef3c7"/><circle cx="38" cy="27" r="12" fill="#1e3a8a"/>`) },
    { name: "Game Room", acronym: "GR" },
    { name: "Art Club", icon: serverIcon("#f97316", "#facc15", `<circle cx="24" cy="26" r="6" fill="white"/><circle cx="40" cy="26" r="6" fill="#fde68a"/><circle cx="32" cy="40" r="6" fill="#fff7ed"/>`) },
    { name: "Study Hall", acronym: "SH" }
];

interface Msg {
    who: number;
    time: string;
    text: string;
    image?: boolean;
}

const MESSAGES: Msg[] = [
    { who: 0, time: "Today at 21:02", text: "ok the new theme looks <b>so</b> clean 👀" },
    { who: 1, time: "Today at 21:03", text: "drop the zip, I'm stealing it" },
    { who: 2, time: "Today at 21:05", text: "the background moves with the mouse?? since when", image: true },
    { who: 3, time: "Today at 21:06", text: `<span class="mention">@You</span> what font is that` },
    { who: 4, time: "Today at 21:08", text: "it's just Discord's normal font, the panels make it look different. try <code>Ctrl + R</code> if it doesn't load" },
    { who: 0, time: "Today at 21:10", text: "typing sounds are the best part honestly" }
];

const CHANNELS = [
    { group: "Text channels" },
    { name: "general", kind: "text", selected: true },
    { name: "showcase", kind: "text" },
    { name: "help", kind: "text" },
    { name: "memes", kind: "text" },
    { group: "Voice channels" },
    { name: "Lounge", kind: "voice" },
    { name: "Gaming", kind: "voice" }
];

const HASH = `<svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M10.99 3.16A1 1 0 1 0 9 2.84L8.15 8H4a1 1 0 0 0 0 2h3.82l-.67 4H3a1 1 0 1 0 0 2h3.82l-.8 4.84a1 1 0 0 0 1.97.32L8.85 16h4.97l-.8 4.84a1 1 0 0 0 1.97.32l.86-5.16H20a1 1 0 1 0 0-2h-3.82l.67-4H21a1 1 0 1 0 0-2h-3.82l.8-4.84a1 1 0 1 0-1.97-.32L15.15 8h-4.97l.8-4.84ZM14.15 14l.67-4H9.85l-.67 4h4.97Z"/></svg>`;
const SPEAKER = `<svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M12 3a1 1 0 0 0-1-1h-.06a1 1 0 0 0-.74.32L5.92 7H3a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h2.92l4.28 4.68a1 1 0 0 0 .74.32H11a1 1 0 0 0 1-1V3ZM15.1 20.75c-.58.14-1.1-.33-1.1-.92v-.03c0-.5.37-.92.85-1.05a7 7 0 0 0 0-13.5A1.11 1.11 0 0 1 14 4.2v-.03c0-.6.52-1.06 1.1-.92a9 9 0 0 1 0 17.5Z"/><path fill="currentColor" d="M15.16 16.51c-.57.28-1.16-.2-1.16-.83v-.14c0-.43.28-.8.63-1.02a3 3 0 0 0 0-5.04c-.35-.23-.63-.6-.63-1.02v-.14c0-.63.59-1.1 1.16-.83a5 5 0 0 1 0 9.02Z"/></svg>`;

export function messageHtml(id: number, name: string, color: string, avatarUrl: string, time: string, text: string, image = false) {
    return `<li id="chat-messages-${id}" class="messageListItem_tf"><div class="message_tf">
      <img class="avatar_tf" src="${avatarUrl}" alt="">
      <div class="contents_tf">
        <h3 class="header_tf"><span id="message-username-${id}" class="username_tf" style="color:${color}">${name}</span><time class="timestamp_tf">${time}</time></h3>
        <div id="message-content-${id}" class="markup_tf messageContent_tf">${text}</div>
        ${image ? `<div class="imageWrapper_tf"><img src="${PICTURE}" alt=""></div>` : ""}
      </div>
    </div></li>`;
}

function chatHtml() {
    return MESSAGES.map((m, i) => {
        const p = PEOPLE[m.who];
        return messageHtml(i + 1, p.name, p.color, p.a, m.time, m.text, m.image);
    }).join("");
}

function voiceHtml() {
    const tiles = [PEOPLE[0], PEOPLE[1], PEOPLE[4], { name: ME.name, a: ME.a }]
        .map((p, i) => `<div class="tile_tf${i === 1 ? " speaking_tf" : ""}"><img src="${p.a}" alt=""><span class="tileName_tf">${p.name}</span></div>`)
        .join("");
    return `<div class="callContainer_tf"><div class="root_tf"><div>
      <div class="container_tf"><svg class="glow_tf" viewBox="0 0 100 100" preserveAspectRatio="none"><defs><radialGradient id="vg"><stop offset="0" stop-color="#5865f2" stop-opacity=".55"/><stop offset="1" stop-color="#5865f2" stop-opacity="0"/></radialGradient></defs><rect width="100" height="100" fill="url(#vg)"/></svg></div>
      <div class="tiles_tf">${tiles}</div>
      <div class="callControls_tf"><button class="callButton_tf">🎤</button><button class="callButton_tf">📷</button><button class="callButton_tf">🖥️</button><button class="callButton_tf leave_tf">✕</button></div>
    </div></div></div>`;
}

const MOCK_CSS = `
:root {
  --background-base-lowest: #121214;
  --background-base-lower: #1a1a1e;
  --background-base-low: #1f1f23;
  --chat-background-default: #1f1f23;
  --background-surface-high: #242429;
  --background-surface-higher: #2a2a30;
  --background-mod-subtle: rgb(255 255 255 / 0.04);
  --background-mod-normal: rgb(255 255 255 / 0.07);
  --interactive-background-hover: rgb(255 255 255 / 0.05);
  --interactive-background-selected: rgb(255 255 255 / 0.09);
  --message-background-hover: rgb(0 0 0 / 0.06);
  --message-mentioned-background-default: rgb(240 177 50 / 0.08);
  --text-default: #dbdee1;
  --text-strong: #f2f3f5;
  --text-muted: #949ba4;
  --text-link: #00a8fc;
  --interactive-text-default: #b5bac1;
  --interactive-text-hover: #dbdee1;
  --interactive-text-active: #ffffff;
  --border-subtle: rgb(255 255 255 / 0.06);
  --input-background-default: #2a2a30;
  --input-placeholder-text-default: #6d6f78;
  --brand-500: #5865f2;
  --scrollbar-thin-thumb: rgb(255 255 255 / 0.2);
  --app-frame-background: #121214;
}
* { box-sizing: border-box; }
html, body { margin: 0; height: 100%; overflow: hidden; background: var(--background-base-lowest); }
body {
  font: 15px/1.375 "gg sans", "Segoe UI", "Noto Sans", system-ui, sans-serif;
  color: var(--text-default);
  -webkit-font-smoothing: antialiased;
  user-select: none;
}
#app-mount { position: relative; height: 100%; background: var(--app-frame-background); }
button { font: inherit; color: inherit; border: 0; background: none; cursor: pointer; }
.appFrame_tf { display: flex; flex-direction: column; height: 100%; }
.titleBar_tf { height: 30px; flex: none; display: flex; align-items: center; justify-content: center; gap: 8px; font-size: 13px; font-weight: 600; color: var(--text-muted); position: relative; z-index: 1; }
.titleBar_tf .dots_tf { position: absolute; right: 10px; display: flex; gap: 14px; opacity: .7; }
.layout_tf { flex: 1; display: flex; min-height: 0; }

.guilds_tf { width: 72px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 12px 0; background: var(--background-base-lowest); }
.listItem_tf { position: relative; }
.wrapper_tf { width: 46px; height: 46px; border-radius: 14px; overflow: hidden; display: grid; place-items: center; background: var(--background-surface-high); cursor: pointer; transition: border-radius .2s; }
.wrapper_tf img { width: 100%; height: 100%; display: block; }
.acronym_tf { font-weight: 700; font-size: 15px; color: var(--text-default); }
.listItem_tf.selected_tf::before { content: ""; position: absolute; left: -13px; top: 8px; width: 4px; height: 30px; border-radius: 0 4px 4px 0; background: var(--text-strong); }
.guildSeparator_tf { width: 32px; height: 2px; border-radius: 1px; background: var(--background-mod-normal); }

.sidebar_tf { width: 240px; flex: none; display: flex; flex-direction: column; min-height: 0; }
.sidebarList_tf { flex: 1; display: flex; flex-direction: column; min-height: 0; background: var(--background-base-lower); }
.guildHeader_tf { height: 48px; flex: none; display: flex; align-items: center; padding: 0 16px; font-weight: 700; color: var(--text-strong); border-bottom: 1px solid var(--border-subtle); }
.channels_tf { padding: 8px 8px; overflow: hidden; }
.group_tf { margin: 16px 8px 4px; font-size: 12px; font-weight: 600; color: var(--text-muted); text-transform: none; }
.containerDefault_tf { padding: 1px 0; }
.link_tf { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 8px; border-radius: 8px; color: var(--interactive-text-default); cursor: pointer; }
.link_tf:hover { background: var(--interactive-background-hover); color: var(--interactive-text-hover); }
.interactiveSelected_tf .link_tf, .link_tf.interactiveSelected_tf { background: var(--interactive-background-selected); color: var(--interactive-text-active); }
.link_tf svg { opacity: .7; flex: none; }
.panels_tf { margin: 8px; padding: 8px; display: flex; align-items: center; gap: 8px; border-radius: 12px; background: var(--background-surface-high); }
.panels_tf img { width: 32px; height: 32px; border-radius: 50%; }
.panels_tf .who_tf { flex: 1; font-size: 14px; font-weight: 600; color: var(--text-strong); line-height: 1.2; }
.panels_tf .who_tf small { display: block; font-weight: 400; font-size: 12px; color: var(--text-muted); }
.panels_tf .icons_tf { display: flex; gap: 10px; opacity: .75; font-size: 14px; }

.chat_tf { flex: 1; display: flex; flex-direction: column; min-width: 0; background: var(--chat-background-default); }
.subtitleContainer_tf { height: 48px; flex: none; display: flex; align-items: center; gap: 8px; padding: 0 16px; border-bottom: 1px solid var(--border-subtle); font-weight: 700; color: var(--text-strong); }
.subtitleContainer_tf .topic_tf { font-weight: 400; color: var(--text-muted); font-size: 14px; padding-left: 10px; margin-left: 4px; border-left: 1px solid var(--border-subtle); }
.content_tf { flex: 1; display: flex; min-height: 0; }
.chatContent_tf { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.scroller_tf { flex: 1; margin: 0; padding: 16px 0 8px; list-style: none; overflow: hidden auto; display: flex; flex-direction: column; justify-content: flex-end; }
.scroller_tf::-webkit-scrollbar { width: 0; }
.message_tf { display: flex; gap: 16px; padding: 6px 16px; margin-top: 10px; }
.message_tf:hover { background: var(--message-background-hover); }
.avatar_tf { width: 40px; height: 40px; border-radius: 50%; flex: none; }
.contents_tf { min-width: 0; }
.header_tf { margin: 0; font-size: 15px; font-weight: 600; display: flex; align-items: baseline; gap: 8px; }
.timestamp_tf { font-size: 12px; font-weight: 400; color: var(--text-muted); }
.markup_tf { color: var(--text-default); user-select: text; }
.markup_tf code { padding: 1px 5px; border-radius: 4px; background: var(--background-mod-normal); font: 13px Consolas, monospace; }
.mention { padding: 0 3px; border-radius: 4px; background: rgb(88 101 242 / 0.3); color: #c9cdfb; font-weight: 500; }
.imageWrapper_tf { margin-top: 8px; width: 320px; max-width: 100%; border-radius: 8px; overflow: hidden; }
.imageWrapper_tf img { display: block; width: 100%; }
.form_tf { padding: 0 16px 20px; flex: none; }
.channelTextArea_tf { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 16px; border-radius: 10px; background: var(--input-background-default); }
.channelTextArea_tf .plus_tf { width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: var(--interactive-text-default); color: var(--background-base-low); font-weight: 700; flex: none; }
.textbox_tf { flex: 1; outline: none; padding: 12px 0; color: var(--text-default); user-select: text; min-height: 22px; max-height: 120px; overflow: auto; white-space: pre-wrap; word-break: break-word; }
.textbox_tf:empty::before { content: attr(data-placeholder); color: var(--input-placeholder-text-default); pointer-events: none; }
.typing_tf { height: 20px; padding: 2px 16px 0; font-size: 12px; color: var(--text-muted); }

.membersWrap_tf { width: 240px; flex: none; background: var(--background-base-lower); overflow: hidden; }
.members_tf { padding: 16px 8px; }
.membersGroup_tf { margin: 8px 8px 4px; font-size: 12px; font-weight: 600; color: var(--text-muted); }
.member_tf { display: flex; align-items: center; gap: 12px; height: 44px; padding: 0 8px; border-radius: 8px; cursor: pointer; color: var(--interactive-text-default); }
.member_tf:hover { background: var(--interactive-background-hover); color: var(--interactive-text-hover); }
.member_tf .pic_tf { position: relative; width: 32px; height: 32px; flex: none; }
.member_tf .pic_tf img { width: 32px; height: 32px; border-radius: 50%; }
.member_tf .pic_tf i { position: absolute; right: -2px; bottom: -2px; width: 12px; height: 12px; border-radius: 50%; border: 3px solid var(--background-base-lower); }
.member_tf.offline_tf { opacity: .4; }

.callContainer_tf { flex: 1; position: relative; background: #000; display: flex; overflow: hidden; }
.root_tf, .root_tf > div { flex: 1; display: flex; flex-direction: column; position: relative; }
.container_tf { position: absolute; inset: 0; pointer-events: none; }
.glow_tf { width: 100%; height: 100%; }
.tiles_tf { flex: 1; display: grid; grid-template-columns: repeat(2, minmax(0, 260px)); align-content: center; justify-content: center; gap: 12px; padding: 24px; position: relative; }
.tile_tf { aspect-ratio: 16 / 10; border-radius: 12px; background: rgb(255 255 255 / 0.06); display: grid; place-items: center; position: relative; }
.tile_tf img { width: 72px; height: 72px; border-radius: 50%; }
.speaking_tf { box-shadow: inset 0 0 0 2px #23a55a; }
.tileName_tf { position: absolute; left: 10px; bottom: 8px; font-size: 13px; font-weight: 600; padding: 2px 8px; border-radius: 6px; background: rgb(0 0 0 / 0.5); }
.callControls_tf { display: flex; justify-content: center; gap: 12px; padding: 0 0 22px; position: relative; }
.callButton_tf { width: 48px; height: 48px; border-radius: 50%; background: rgb(255 255 255 / 0.1); font-size: 18px; }
.leave_tf { background: #da373c; color: white; }

.hidden_tf { display: none !important; }
`;

export function mockDocument() {
    const servers = SERVERS.map((s, i) => `<div class="listItem_tf${i === 0 ? " selected_tf" : ""}" data-server="${i}" title="${s.name}">
        <div class="wrapper_tf" role="button" data-list-item-id="guildsnav___${i}">${s.icon ? `<img src="${s.icon}" alt="">` : `<div class="acronym_tf">${s.acronym}</div>`}</div>
      </div>`).join("");
    const channels = CHANNELS.map((c, i) => "group" in c
        ? `<div class="group_tf">${c.group}</div>`
        : `<div class="containerDefault_tf${c.selected ? " interactiveSelected_tf" : ""}" data-list-item-id="channels___${i}" data-channel="${c.name}" data-kind="${c.kind}">
             <a class="link_tf">${c.kind === "voice" ? SPEAKER : HASH}<span>${c.name}</span></a>
           </div>`).join("");
    const status: Record<string, string> = { online: "#23a55a", idle: "#f0b232", dnd: "#f23f43", offline: "#80848e" };
    const members = PEOPLE.map((p, i) => `<div class="member_tf${p.status === "offline" ? " offline_tf" : ""}" data-list-item-id="members___${i}">
        <div class="pic_tf"><img src="${p.a}" alt=""><i style="background:${status[p.status]}"></i></div><span style="color:${p.color}">${p.name}</span>
      </div>`).join("");

    return `<!DOCTYPE html>
<html class="theme-dark visual-refresh">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data: blob:; media-src 'self' data: blob:; form-action 'none'">
<style id="tf-mock">${MOCK_CSS}</style>
<style id="tf-theme"></style>
</head>
<body>
<div id="app-mount">
  <div class="appFrame_tf">
    <div class="titleBar_tf"><span class="serverTitle_tf">Theme Forge</span><span class="dots_tf"><span>—</span><span>☐</span><span>✕</span></span></div>
    <div class="layout_tf">
      <nav class="guilds_tf">
        <div class="listItem_tf"><div class="wrapper_tf" role="button"><img src="${avatar("#5865f2", "#5865f2", "✦")}" alt=""></div></div>
        <div class="guildSeparator_tf"></div>
        ${servers}
      </nav>
      <div class="sidebar_tf">
        <div class="sidebarList_tf">
          <header class="guildHeader_tf">Theme Forge</header>
          <div class="channels_tf">${channels}</div>
        </div>
        <section class="panels_tf"><img src="${ME.a}" alt=""><div class="who_tf">${ME.name}<small>Online</small></div><div class="icons_tf"><span>🎤</span><span>🎧</span><span>⚙</span></div></section>
      </div>
      <main class="chat_tf">
        <section class="subtitleContainer_tf"><span class="title_tf">${HASH} <span class="channelName_tf">general</span></span><span class="topic_tf">Show off your themes</span></section>
        <div class="content_tf">
          <div class="chatContent_tf" data-view="text">
            <ol class="scroller_tf">${chatHtml()}</ol>
            <form class="form_tf">
              <div class="channelTextArea_tf"><span class="plus_tf">+</span><div class="textbox_tf" role="textbox" contenteditable="true" data-placeholder="Message #general"></div></div>
            </form>
          </div>
          ${voiceHtml().replace('class="callContainer_tf"', 'class="callContainer_tf hidden_tf" data-view="voice"')}
          <aside class="membersWrap_tf"><div class="members_tf"><div class="membersGroup_tf">Online — 5</div>${members}</div></aside>
        </div>
      </main>
    </div>
  </div>
</div>
</body>
</html>`;
}

export { PEOPLE, SERVERS };
