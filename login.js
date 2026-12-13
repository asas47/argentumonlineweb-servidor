const funct = require("./functions");
const vars = require("./vars");
const game = require("./game");
const socket = require("./socket");
const bcrypt = require("bcrypt-nodejs");
const pkg = require("./package");
const npcs = require("./npcs");
const handleProtocol = require("./handleProtocol");
const _ = require("lodash");

const login = new Login();

function Login() {
    this.disconnectAllCharacters = function(ws, account) {
        for (var i in vars.personajes) {
            if (
                vars.clients[i] &&
                vars.personajes[i].idAccount == account._id
            ) {
                game.closeForce(i);
            }
        }
    };

    this.connect = async function(
        ws,
        idAccount,
        idCharacter,
        email,
        typeGame,
        idChar
    ) {
        try {
                if (Number(typeGame) === 2) {
                    let accName = "Tester";
                    let accId = idAccount || "test_account";
                    try {
                        const account = await funct.fetchUrl(
                            `/character?idAccount=${encodeURIComponent(idAccount)}&email=${encodeURIComponent(email)}`,
                            { headers: { Authorization: vars.tokenAuth } }
                        );
                        if (account && account.account && account.account._id) {
                            login.disconnectAllCharacters(ws, account.account);
                            accName = account.account.name;
                            accId = account.account._id;
                        }
                    } catch (e) {}
                    return this.connectCharacterPvP(ws, accName, accId, idChar || 0);
                }

                const date = new Date();
                const result = await funct.fetchUrl(
                    `/character?idAccount=${encodeURIComponent(idAccount)}&idCharacter=${encodeURIComponent(idCharacter)}&email=${encodeURIComponent(email)}`,
                    { headers: { Authorization: vars.tokenAuth } }
                );

                if (!result || result.err || !result.account || !result.account._id || !result.character || !result.character._id) {
                    handleProtocol.error("No se encontró el personaje o la cuenta.", ws);
                    return;
                }

                login.disconnectAllCharacters(ws, result.account);
                let personaje = _.cloneDeep(result.character);
                if (!Array.isArray(personaje.items)) personaje.items = [];
                if (!Array.isArray(personaje.spells)) personaje.spells = [];
                personaje.sta = personaje.sta || 100;
                personaje.maxSta = personaje.maxSta || 100;
                personaje.elu = personaje.expNextLevel || 300;
                personaje.clase = vars.nameClases[personaje.idClase] || "Guerrero";
                personaje.raza = vars.nameRazas[personaje.idRaza] || "Humano";
                personaje.genero = (vars.nameGeneros && vars.nameGeneros[personaje.idGenero]) ? vars.nameGeneros[personaje.idGenero] : "Hombre";

                if (personaje.banned > date) {
                    handleProtocol.error(
                        "Tu personaje se encuentra baneado.",
                        ws
                    );
                    return;
                }

                ws.id = login.createId();

                personaje.id = String(ws.id);
                personaje.nameCharacter = personaje.name;

                // FORZADO AL MAPA PRINCIPAL (MAPA 1)
                personaje.map = 1;
                if (!personaje.posX || personaje.posX < 1 || personaje.posX > 100) {
                    personaje.posX = 50;
                }
                if (!personaje.posY || personaje.posY < 1 || personaje.posY > 100) {
                    personaje.posY = 50;
                }

                personaje.pos = {
                    x: personaje.posX,
                    y: personaje.posY
                };

                personaje.heading = 2;

                personaje.moveOffsetX = 0;
                personaje.moveOffsetY = 0;

                personaje.dialogTimer = 0;
                personaje.hitTimer = 0;
                personaje.hitSpell = 0;
                personaje.hitUseItem = 0;

                personaje.cooldownFuerza = 0;
                personaje.cooldownAgilidad = 0;

                personaje.bkAttrFuerza = personaje.attrFuerza;
                personaje.bkAttrAgilidad = personaje.attrAgilidad;

                personaje.seguroActivado = true;

                personaje.cerrado = false;

                personaje.meditar = false;

                personaje.inmovilizado = 0;

                personaje.fxId = 0;
                personaje.frameFxCounter = 0;

                personaje.zonaSegura = 0;

                personaje.spell = {
                    lanzados: 0,
                    tiempoTotal: 0,
                    startTimer: 0
                };

                personaje.hit = {
                    hits: 0,
                    tiempoTotal: 0,
                    startTimer: 0
                };

                personaje.walk = {
                    pasos: 0,
                    tiempoTotal: 0,
                    startTimer: 0
                };

                personaje.useObj = {
                    startTimer: 0,
                    usos: 0,
                    tiempoTotal: 0,
                    adv: 0
                };

                personaje.inv = {};

                personaje.items.map(item => {
                    const idPos = item.idPos;

                    personaje.inv[idPos] = {
                        idItem: item.idItem,
                        cant: item.cant,
                        equipped: item.equipped
                    };

                    const obj = vars.datObj[item.idItem];

                    if (!personaje.dead && item.equipped && obj) {
                        if (obj.objType == vars.objType.armaduras) {
                            if (!personaje.navegando) {
                                personaje.idBody = obj.anim;
                            }
                            personaje.idItemBody = idPos;
                        } else if (obj.objType == vars.objType.armas) {
                            if (!personaje.navegando) {
                                personaje.idWeapon = obj.anim;
                            }
                            personaje.idItemWeapon = idPos;
                        } else if (obj.objType == vars.objType.escudos) {
                            if (!personaje.navegando) {
                                personaje.idShield = obj.anim;
                            }
                            personaje.idItemShield = idPos;
                        } else if (obj.objType == vars.objType.cascos) {
                            if (!personaje.navegando) {
                                personaje.idHelmet = obj.anim;
                            }
                            personaje.idItemHelmet = idPos;
                        } else if (obj.objType == vars.objType.flechas) {
                            personaje.idItemArrow = idPos;
                        }
                    }
                });

                personaje.pasosGenerales = 0;

                let spells = {};

                personaje.spells.map(spell => {
                    spells[spell.idPos] = {
                        idSpell: spell.idSpell
                    };
                });

                personaje.spells = spells;

                vars.personajes[ws.id] = personaje;

                vars.clients[ws.id] = ws;

                if (
                    vars.mapData[1][vars.personajes[ws.id].pos.y][vars.personajes[ws.id].pos.x].id
                ) {
                    const pos = game.getFreeSpace(ws, 1, 50, 50);

                    vars.personajes[ws.id].pos.y = pos.y;
                    vars.personajes[ws.id].pos.x = pos.x;
                }

                vars.mapData[1][vars.personajes[ws.id].pos.y][vars.personajes[ws.id].pos.x].id = ws.id;

                personaje.ip = socket.getIp(ws);

                try {
                    const bodyPersonaje = {
                        ip: personaje.ip,
                        updatedAt: new Date()
                    };
                    await funct.fetchUrl(
                        `/character_save/${personaje._id}`,
                        {
                            method: "PUT",
                            body: JSON.stringify(bodyPersonaje),
                            headers: {
                                "Content-Type": "application/json",
                                Authorization: vars.tokenAuth
                            }
                        }
                    );
                } catch (e) {}

                var personajeWS = vars.personajes[ws.id];

                if (
                    personajeWS.privileges == 1 ||
                    personajeWS.privileges == 2
                ) {
                    personajeWS.color = "#419900";
                    personajeWS.clan = "<AOW Staff>";
                } else {
                    if (personajeWS.criminal) {
                        personajeWS.color = "red";
                        personajeWS.clan = "";
                    } else {
                        personajeWS.color = "#3333ff";
                        personajeWS.clan = "";
                    }
                }

                handleProtocol.sendMyCharacter(personajeWS);
                socket.send(ws);

                funct.sendTelegramMessage(
                    `[Servidor] Usuario ${
                        personajeWS.nameCharacter
                    } conectado en mapa ${vars.personajes[ws.id].map}.`
                );

                vars.usuariosOnline++;

                funct.sendTelegramMessage(
