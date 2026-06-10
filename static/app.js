let ws;
let user;

const sessionId =
Math.random()
.toString(36)
.substring(2,10)
.toUpperCase();

document.addEventListener("DOMContentLoaded", ()=>{

    const sid = document.getElementById("session-id");

    if(sid){
        sid.textContent = sessionId;
    }

    updateDate();

    setInterval(updateUptime,1000);
});

let startTime = Date.now();

function updateUptime(){

    const seconds =
    Math.floor(
        (Date.now()-startTime)/1000
    );

    const h =
    String(Math.floor(seconds/3600))
    .padStart(2,"0");

    const m =
    String(
        Math.floor((seconds%3600)/60)
    ).padStart(2,"0");

    const s =
    String(seconds%60)
    .padStart(2,"0");

    const uptime =
    `${h}:${m}:${s}`;

    const u1 =
    document.getElementById("uptime");

    const u2 =
    document.getElementById("uptime2");

    if(u1) u1.textContent = uptime;
    if(u2) u2.textContent = uptime;
}

function updateDate(){

    const d =
    new Date()
    .toLocaleDateString();

    const badge =
    document.getElementById(
        "date-badge"
    );

    if(badge){
        badge.textContent = d;
    }
}

function togglePw(){

    const pw =
    document.getElementById(
        "access-code"
    );

    pw.type =
    pw.type==="password"
    ? "text"
    : "password";
}

async function login(){

    user =
    document
    .getElementById("node-name")
    .value
    .trim();

    const code =
    document
    .getElementById("access-code")
    .value
    .trim();

    if(!user){

        alert(
            "Enter a node name"
        );

        return;
    }

    try{

        const r =
        await fetch(
            "/verify/" +
            encodeURIComponent(code)
        );

        const j =
        await r.json();

        if(!j.valid){

            document
            .getElementById(
                "login-error"
            )
            .classList
            .remove("hidden");

            return;
        }

        document
        .getElementById(
            "login-screen"
        )
        .classList
        .add("hidden");

        document
        .getElementById(
            "app"
        )
        .classList
        .remove("hidden");

        document
        .getElementById(
            "display-node-name"
        )
        .textContent = user;

        connectWebSocket();

    }
    catch(err){

        console.error(err);

        alert(
            "Unable to connect to server"
        );
    }
}

function connectWebSocket(){

    const protocol =
    location.protocol === "https:"
    ? "wss://"
    : "ws://";

    ws =
    new WebSocket(
        protocol +
        location.host +
        "/ws"
    );

    ws.onopen = ()=>{

        const status =
        document.getElementById(
            "conn-status"
        );

        if(status){
            status.textContent =
            "CONNECTED";
        }

        ws.send(
            JSON.stringify({
                type:"join",
                user:user
            })
        );
    };

    ws.onmessage = (event)=>{

        const data =
        JSON.parse(event.data);

        if(data.type==="typing"){

            if(data.user===user){
                return;
            }

            document
            .getElementById(
                "typing-name"
            )
            .textContent =
            data.user;

            document
            .getElementById(
                "typing-indicator"
            )
            .classList
            .remove("hidden");

            setTimeout(()=>{

                document
                .getElementById(
                    "typing-indicator"
                )
                .classList
                .add("hidden");

            },1500);

            return;
        }

        if(data.type==="message"){

            addMessage(
                data.user,
                data.message
            );
        }
    };

    ws.onclose = ()=>{

        const status =
        document.getElementById(
            "conn-status"
        );

        if(status){
            status.textContent =
            "DISCONNECTED";
        }
    };
}

function addMessage(sender,message){

    const container =
    document.getElementById(
        "messages"
    );

    const msg =
    document.createElement("div");

    msg.className =
sender === user
? "message self"
: "message other";

    msg.innerHTML = `
        <div class="message-user">
            ${sender}
        </div>

        <div class="message-text">
            ${message}
        </div>
    `;

    container.appendChild(msg);

    container.scrollTop =
    container.scrollHeight;
    msg.innerHTML = `
<div class="message-user">
    ${sender}
</div>

<div class="message-text">
    ${message}
</div>
`;
}
function sendMessage(){

    console.log("STEP1: sendMessage called");

    const input =
    document.getElementById("msg-input");

    const text =
    input.value.trim();

    console.log("STEP2: text =", text);

    if(!text){
        console.log("STEP3: empty text");
        return;
    }

    if(!ws){
        console.log("STEP4: ws is null");
        return;
    }

    console.log("STEP5: websocket state =", ws.readyState);

    ws.send(
        JSON.stringify({
            type:"message",
            user:user,
            message:text
        })
    );

    console.log("STEP6: message sent");

    input.value="";
}

// function sendMessage(){

//     const input =
//     document.getElementById(
//         "msg-input"
//     );

//     const text =
//     input.value.trim();

//     if(!text){
//         return;
//     }

//    if(
//     !ws ||
//     ws.readyState !== WebSocket.OPEN
// ){
//     console.log(
//         "WebSocket not connected"
//     );
//     return;
// }

//     input.value = "";
// }

document
.getElementById("msg-input")
.addEventListener(
    "input",
    ()=>{

        if(!ws || ws.readyState !== WebSocket.OPEN){
            return;
        }

        ws.send(
            JSON.stringify({
                type:"typing",
                user:user
            })
        );
    }
);

function toggleExpand(){

    document
    .querySelector(".right-panel")
    .classList
    .toggle("expanded");
}
