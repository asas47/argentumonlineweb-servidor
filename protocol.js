var game = require('./game');
var login = require('./login');
var socket = require('./socket');
var funct = require('./functions');
var vars = require('./vars');
var command = require('./commands');
var respawn = require('./respawn');
var pkg = require('./package');
var npcs = require('./npcs');
var handleProtocol = require('./handleProtocol');

var protocol = new Protocol();

var dictionaryServer = {};

dictionaryServer[pkg.serverPacketID.changeHeading] = changeHeading;
dictionaryServer[pkg.serverPacketID.click] = eventClick;
dictionaryServer[pkg.serverPacketID.useItem] = useItem;
dictionaryServer[pkg.serverPacketID.equiparItem] = equiparItem;
dictionaryServer[pkg.serverPacketID.connectCharacter] = connectCharacter;
dictionaryServer[pkg.serverPacketID.position] = position;
dictionaryServer[pkg.serverPacketID.dialog] = dialog;
dictionaryServer[pkg.serverPacketID.ping] = ping;
dictionaryServer[pkg.serverPacketID.attackMele] = attackMele;
dictionaryServer[pkg.serverPacketID.attackRange] = attackRange;
dictionaryServer[pkg.serverPacketID.attackSpell] = attackSpell;
dictionaryServer[pkg.serverPacketID.tirarItem] = tirarItem;
dictionaryServer[pkg.serverPacketID.agarrarItem] = agarrarItem;
dictionaryServer[pkg.serverPacketID.buyItem] = buyItem;
dictionaryServer[pkg.serverPacketID.sellItem] = sellItem;
dictionaryServer[pkg.serverPacketID.changeSeguro] = changeSeguro;

function Protocol() {
    try {
        this.handleData = function(ws, packageID) {
            dictionaryServer[packageID](ws);
        };
    } catch (err) {
        funct.dumpError(err);
    }
}

function buyItem(ws) {
    try {
        var idPos = pkg.getByte();
        var cant = pkg.getShort();

        game.buyItem(ws.id, idPos, cant);
    } catch (err) {
        funct.dumpError(err);
    }
}

function changeSeguro(ws) {
    if (vars.personajes[ws.id].seguroActivado) {
        vars.personajes[ws.id].seguroActivado = false;
    } else {
        vars.personajes[ws.id].seguroActivado = true;
    }
}

function sellItem(ws) {
    try {
        var idPos = pkg.getByte();
        var cant = pkg.getShort();

        game.sellItem(ws.id, idPos, cant);
    } catch (err) {
        funct.dumpError(err);
    }
}

function changeHeading(ws) {
    try {
        var heading = pkg.getByte();

        if (heading < 1 || heading > 4) {
            return;
        }

        vars.personajes[ws.id].heading = heading;

        game.loopArea(ws, function(target) {
            if (!target.isNpc && target.id != ws.id) {
                handleProtocol.changeHeading(ws.id, heading, vars.clients[target.id]);
            }
        });
    } catch (err) {
        funct.dumpError(err);
    }
}

function eventClick(ws) {
    try {
        var x = pkg.getByte();
        var y = pkg.getByte();

        if (x < 1 || x > 100 || y < 1 || y > 100) {
            return;
        }

        var user = vars.personajes[ws.id];
        if (!user) return;

        var pos = { x: x, y: y };
        var objMap = "", obj = "";

        if (game.hayObj(user.map, pos)) {
            objMap = game.objMap(user.map, pos);
            obj = vars.datObj[objMap.objIndex];
            if (obj.objType == vars.objType.puerta) {
                game.openDoor(ws.id, pos, objMap, obj);
            }
            handleProtocol.console(obj.name + ' - ' + objMap.amount, 'white', 1, 0, ws);
        } else if (game.hayObj(user.map, { x: pos.x + 1, y: pos.y })) {
            objMap = game.objMap(user.map, { x: pos.x + 1, y: pos.y });
            obj = vars.datObj[objMap.objIndex];
            if (obj.objType == vars.objType.puerta) {
                game.openDoor(ws.id, { x: pos.x + 1, y: pos.y }, objMap, obj);
            }
            handleProtocol.console(obj.name + ' - ' + objMap.amount, 'white', 1, 0, ws);
        } else if (game.hayObj(user.map, { x: pos.x + 1, y: pos.y + 1 })) {
            objMap = game.objMap(user.map, { x: pos.x + 1, y: pos.y + 1 });
            obj = vars.datObj[objMap.objIndex];
            if (obj.objType == vars.objType.puerta) {
                game.openDoor(ws.id, { x: pos.x + 1, y: pos.y + 1 }, objMap, obj);
            }
            handleProtocol.console(obj.name + ' - ' + objMap.amount, 'white', 1, 0, ws);
        } else if (game.hayObj(user.map, { x: pos.x, y: pos.y + 1 })) {
            objMap = game.objMap(user.map, { x: pos.x, y: pos.y + 1 });
            obj = vars.datObj[objMap.objIndex];
            if (obj.objType == vars.objType.puerta) {
                game.openDoor(ws.id, { x: pos.x, y: pos.y + 1 }, objMap, obj);
            }
            handleProtocol.console(obj.name + ' - ' + objMap.amount, 'white', 1, 0, ws);
        }

        var tileSelected = vars.mapData[vars.personajes[ws.id].map][y][x];
        if (!tileSelected.id) {
            tileSelected = vars.mapData[vars.personajes[ws.id].map][y + 1][x];
        }

        if (tileSelected.id) {
            var pjSelected = vars.personajes[tileSelected.id] || vars.npcs[tileSelected.id];

            if (pjSelected.isNpc && pjSelected.desc) {
                handleProtocol.dialog(tileSelected.id, pjSelected.desc, '', 'white', 0, ws);
            }

            if (pjSelected.isNpc && (pjSelected.npcType === vars.npcType.sacerdote || pjSelected.npcType === vars.npcType.sacerdoteNewbie)) {
                if (user.dead) {
                    game.revivirUsuario(ws.id);
                } else if (user.hp < user.maxHp) {
                    user.hp = user.maxHp;
                    handleProtocol.updateHP(user.hp, ws);
                }
            }

            if (pjSelected.isNpc && pjSelected.npcType === vars.npcType.comerciante && !user.dead) {
                user.npcTrade = tileSelected.id;
                var npcTmp = vars.npcs[tileSelected.id];
                if (npcTmp && (Math.abs(user.pos.x - npcTmp.pos.x) > 2 || Math.abs(user.pos.y - npcTmp.pos.y) > 2)) {
                    handleProtocol.console('Te encuentras muy lejos para comerciar.', 'white', 1, 0, ws);
                    return;
                }
                handleProtocol.openTrade(ws.id, tileSelected.id, ws);
            }

            var msg = "";
            if (pjSelected.privileges == 1 || pjSelected.privileges == 2) {
                handleProtocol.console('Ves a ' + pjSelected.nameCharacter + ' <AOW Staff>', '#419900', 1, 0, ws);
            } else if (pjSelected.isNpc) {
                msg = 'Ves a ' + pjSelected.nameCharacter + ' [NPC]';
                if (pjSelected.maxHp > 0) msg += ' [Vida: ' + pjSelected.hp + '/' + pjSelected.maxHp + ']';
                if (pjSelected.paralizado) msg += ' [Paralizado]';
                if (pjSelected.inmovilizado) msg += ' [Inmovilizado]';
                handleProtocol.console(msg, '#FFA500', 1, 0, ws);
            } else {
                msg = 'Ves a ' + pjSelected.nameCharacter + ' [' + vars.nameClases[pjSelected.idClase] + '] [Nivel: ' + pjSelected.level + ']';
                var color = "#3333ff";
                if (pjSelected.criminal) {
                    msg += " - Criminal";
                    color = "red";
                } else {
                    msg += " - Ciudadano";
                }
                handleProtocol.console(msg, color, 1, 0, ws);
            }
        }
    } catch (err) {
        funct.dumpError(err);
    }
}

function useItem(ws) {
    try {
        game.useItem(ws, pkg.getInt());
    } catch (err) {
        funct.dumpError(err);
    }
}

function agarrarItem(ws) {
    try {
        game.agarrarItem(ws);
    } catch (err) {
        funct.dumpError(err);
    }
}

function tirarItem(ws) {
    try {
        game.tirarItem(ws, pkg.getInt(), pkg.getShort());
    } catch (err) {
        funct.dumpError(err);
    }
}

function equiparItem(ws) {
    try {
        var idPos = pkg.getInt();
        var user = vars.personajes[ws.id];

        if (user.dead) {
            handleProtocol.console('Los muertos no pueden equipar items.', 'white', 0, 0, ws);
            return;
        }
        if (user.meditar) {
            handleProtocol.console('Debes dejar de meditar para realizar esta acción.', 'white', 0, 0, ws);
            return;
        }
        if (user.navegando) {
            handleProtocol.console('Debes dejar de navegar para realizar esta acción.', 'white', 0, 0, ws);
            return;
        }

        var itemInventary = user.inv[idPos];
        if (itemInventary) {
            var item = vars.datObj[itemInventary.idItem];
            switch (item.objType) {
                case vars.objType.armaduras:
                    if (itemInventary.equipped) {
                        user.idBody = game.bodyNaked(ws.id);
                        if (user.idItemBody && user.inv[user.idItemBody]) user.inv[user.idItemBody].equipped = 0;
                        user.idItemBody = 0;
                    } else {
                        user.idBody = item.anim;
                        if (user.idItemBody && user.inv[user.idItemBody]) user.inv[user.idItemBody].equipped = 0;
                        user.idItemBody = idPos;
                        itemInventary.equipped = 1;
                    }
                    game.loopArea(ws, function(target) {
                        if (!target.isNpc) handleProtocol.changeRopa(ws.id, user.idBody, idPos, vars.clients[target.id]);
                    });
                    break;

                case vars.objType.armas:
                    if (itemInventary.equipped) {
                        user.idWeapon = 0;
                        if (user.idItemWeapon && user.inv[user.idItemWeapon]) user.inv[user.idItemWeapon].equipped = 0;
                        user.idItemWeapon = 0;
                    } else {
                        user.idWeapon = item.anim;
                        if (user.idItemWeapon && user.inv[user.idItemWeapon]) user.inv[user.idItemWeapon].equipped = 0;
                        user.idItemWeapon = idPos;
                        itemInventary.equipped = 1;
                    }
                    game.loopArea(ws, function(target) {
                        if (!target.isNpc) {
                            handleProtocol.changeWeapon(ws.id, user.idWeapon, idPos, vars.clients[target.id]);
                            handleProtocol.playSound(ws.id, vars.arSounds.SND_SACARARMA, vars.clients[target.id]);
                        }
                    });
                    break;

                case vars.objType.flechas:
                    if (itemInventary.equipped) {
                        if (user.idItemArrow && user.inv[user.idItemArrow]) user.inv[user.idItemArrow].equipped = 0;
                        user.idItemArrow = 0;
                    } else {
                        if (user.idItemArrow && user.inv[user.idItemArrow]) user.inv[user.idItemArrow].equipped = 0;
                        user.idItemArrow = idPos;
                        itemInventary.equipped = 1;
                    }
                    game.loopArea(ws, function(target) {
                        if (!target.isNpc) handleProtocol.changeArrow(ws.id, idPos, vars.clients[target.id]);
                    });
                    break;

                case vars.objType.escudos:
                    if (itemInventary.equipped) {
                        user.idShield = 0;
                        if (user.idItemShield && user.inv[user.idItemShield]) user.inv[user.idItemShield].equipped = 0;
                        user.idItemShield = 0;
                    } else {
                        user.idShield = item.anim;
                        if (user.idItemShield && user.inv[user.idItemShield]) user.inv[user.idItemShield].equipped = 0;
                        user.idItemShield = idPos;
                        itemInventary.equipped = 1;
                    }
                    game.loopArea(ws, function(target) {
                        if (!target.isNpc) handleProtocol.changeShield(ws.id, user.idShield, idPos, vars.clients[target.id]);
                    });
                    break;

                case vars.objType.cascos:
                    if (itemInventary.equipped) {
                        user.idHelmet = 0;
                        if (user.idItemHelmet && user.inv[user.idItemHelmet]) user.inv[user.idItemHelmet].equipped = 0;
                        user.idItemHelmet = 0;
                    } else {
                        user.idHelmet = item.anim;
                        if (user.idItemHelmet && user.inv[user.idItemHelmet]) user.inv[user.idItemHelmet].equipped = 0;
                        user.idItemHelmet = idPos;
                        itemInventary.equipped = 1;
                    }
                    game.loopArea(ws, function(target) {
                        if (!target.isNpc) handleProtocol.changeHelmet(ws.id, user.idHelmet, idPos, vars.clients[target.id]);
                    });
                    break;
            }
        }
    } catch (err) {
        funct.dumpError(err);
    }
}

function connectCharacter(ws) {
    try {
        const idAccount = pkg.getString().trim();
        const idCharacter = pkg.getString().trim();
        const email = pkg.getString().trim();
        const typeGame = pkg.getByte();
        const idChar = pkg.getByte();

        login.connect(ws, idAccount, idCharacter, email, typeGame, idChar);
    } catch (err) {
        funct.dumpError(err);
    }
}

function position(ws) {
    try {
        if (!game.existPjOrClose(ws)) return;
        var user = vars.personajes[ws.id];

        user.walk.pasos++;
        var heading = pkg.getByte();
        if (heading < 1 || heading > 5) return;

        if (user.inmovilizado || user.paralizado) {
            if (+Date.now() - user.cooldownParalizado < vars.timeInmo) {
                user.heading = heading;
                game.loopArea(ws, function(target) {
                    if (!target.isNpc && target.id != ws.id) {
                        handleProtocol.changeHeading(ws.id, heading, vars.clients[target.id]);
                    }
                });
                return;
            } else {
                user.inmovilizado = 0;
                user.paralizado = 0;
                user.cooldownParalizado = 0;
                handleProtocol.inmo(ws.id, 0, ws);
                return;
            }
        }

        if (user.meditar) {
            user.meditar = false;
            handleProtocol.console('Terminas de meditar.', 'white', 0, 0, ws);
            game.loopArea(ws, function(client) {
                if (!client.isNpc) handleProtocol.animFX(ws.id, 0, vars.clients[client.id]);
            });
        }

        var oldX = user.pos.x;
        var oldY = user.pos.y;
        var newX = 0;
        var newY = 0;

        if (heading == vars.direcciones.right) newX = 1;
        else if (heading == vars.direcciones.left) newX = -1;
        else if (heading == vars.direcciones.down) newY = 1;
        else if (heading == vars.direcciones.up) newY = -1;

        var posX = oldX + newX;
        var posY = oldY + newY;
        user.heading = heading;

        var tileExit = vars.mapa[user.map][posY][posX].tileExit;
        if (typeof tileExit !== 'undefined') {
            npcs.deleteUserToAllNpcs(ws.id);
            game.telep(ws, tileExit.map, tileExit.x, tileExit.y);
            return;
        }

        if (!game.legalPos(posX, posY, user.map, user.navegando)) {
            handleProtocol.actPositionServer(user.pos, user.heading, ws);
            return;
        }

        vars.mapData[user.map][oldY][oldX].id = 0;
        vars.mapData[user.map][posY][posX].id = ws.id;
        user.pos.x = posX;
        user.pos.y = posY;

        game.loopArea(ws, function(target) {
            if (!target.isNpc && target.id != ws.id) {
                handleProtocol.actPosition(ws.id, user.pos, vars.clients[target.id]);
            }
        });

        game.setNewAreas(ws);
    } catch (err) {
        funct.dumpError(err);
    }
}

function dialog(ws) {
    try {
        if (!game.existPjOrClose(ws)) return;
        var user = vars.personajes[ws.id];

        if (+Date.now() - user.dialogTimer > 500) {
            var msg = pkg.getString().trim();
            if (!msg || user.muted > new Date()) return;
            if (msg.length > vars.textMaxLength) msg = msg.slice(0, vars.textMaxLength);
            user.dialogTimer = +Date.now();

            if (msg[0] == "/") {
                command.msg(msg, ws);
                return;
            }

            var color = (user.privileges == 1 || user.privileges == 2) ? "#419900" : "white";
            var name = game.getName(ws.id);

            game.loopArea(ws, function(target) {
                if (!target.isNpc) {
                    handleProtocol.dialog(ws.id, msg, name, color, 1, vars.clients[target.id]);
                }
            });
        }
    } catch (err) {
        funct.dumpError(err);
    }
}

function ping(ws) {
    try {
        handleProtocol.pong(ws);
    } catch (err) {
        funct.dumpError(err);
    }
}

function attackMele(ws) {
    try {
        if (!game.existPjOrClose(ws)) return;
        var user = vars.personajes[ws.id];

        if (user.dead) {
            handleProtocol.console('Los muertos no pueden atacar.', 'white', 0, 0, ws);
            return;
        }
        if (user.meditar) {
            handleProtocol.console('Debes dejar de meditar para realizar esta acción.', 'white', 0, 0, ws);
            return;
        }

        var itemWeapon = user.inv[user.idItemWeapon];
        if (itemWeapon && vars.datObj[itemWeapon.idItem].proyectil) {
            handleProtocol.console('No puedes usar esta arma así.', 'white', 0, 0, ws);
            return;
        }

        if (+Date.now() - user.hitTimer < 1000) return;
        user.hitTimer = +Date.now();

        var x = user.pos.x;
        var y = user.pos.y;
        var recibe = "";

        switch (user.heading) {
            case 1: recibe = vars.mapData[user.map][y - 1][x].id; break;
            case 2: recibe = vars.mapData[user.map][y + 1][x].id; break;
            case 3: recibe = vars.mapData[user.map][y][x + 1].id; break;
            case 4: recibe = vars.mapData[user.map][y][x - 1].id; break;
        }

        if (!recibe) return;
        var pjSelected = vars.personajes[recibe] || vars.npcs[recibe];
        if (!pjSelected) return;

        if (pjSelected.dead) {
            handleProtocol.console('No puedes atacar a un usuario muerto.', 'white', 0, 0, ws);
            return;
        }

        if (pjSelected.hp > 0) {
            var dmg = pjSelected.isNpc ? game.userDmgNpc(ws.id, pjSelected.id) : game.userDmgUser(ws.id, pjSelected.id);
            if (dmg) {
                game.loopArea(ws, function(target) {
                    if (!target.isNpc) handleProtocol.dialog(ws.id, '' + dmg, '', 'red', 0, vars.clients[target.id]);
                });
                respawn.muere(ws, recibe);
            }
        }
    } catch (err) {
        funct.dumpError(err);
    }
}

function attackRange(ws) {
    try {
        if (!game.existPjOrClose(ws)) return;
        var user = vars.personajes[ws.id];

        if (user.dead || user.meditar) return;
        var itemWeapon = user.inv[user.idItemWeapon];
        if (!itemWeapon || !vars.datObj[itemWeapon.idItem].proyectil) return;
        if (!user.idItemArrow) {
            handleProtocol.console('No tienes flechas equipadas.', 'white', 0, 0, ws);
            return;
        }

        if (+Date.now() - user.hitSpell < 750) return;
        user.hitSpell = +Date.now();

        var pos = { x: pkg.getByte(), y: pkg.getByte() };
        if (pos.x < 0 || pos.x > 100 || pos.y < 0 || pos.y > 100) return;

        var tileSelected = vars.mapData[user.map][pos.y][pos.x];
        if (!tileSelected.id) tileSelected = vars.mapData[user.map][pos.y + 1][pos.x];

        if (tileSelected.id) {
            var pjSelected = vars.personajes[tileSelected.id] || vars.npcs[tileSelected.id];
            if (pjSelected && !pjSelected.dead && pjSelected.hp > 0) {
                var dmg = pjSelected.isNpc ? game.userDmgNpc(ws.id, pjSelected.id) : game.userDmgUser(ws.id, pjSelected.id);
                if (dmg) {
                    game.loopArea(ws, function(target) {
                        if (!target.isNpc) handleProtocol.dialog(ws.id, '' + dmg, '', 'red', 0, vars.clients[target.id]);
                    });
                    respawn.muere(ws, tileSelected.id);
                }
            }
        }
        game.quitarUserInvItem(ws.id, user.idItemArrow, 1);
    } catch (err) {
        funct.dumpError(err);
    }
}

function attackSpell(ws) {
    try {
        if (!game.existPjOrClose(ws)) return;
        var user = vars.personajes[ws.id];

        if (user.dead || user.meditar) return;
        if (+Date.now() - user.hitSpell < 750) return;
        user.hitSpell = +Date.now();

        var idPos = pkg.getByte();
        if (!user.spells[idPos]) return;

        var idSpell = user.spells[idPos].idSpell;
        var datSpell = vars.datSpell[idSpell];
        if (user.mana < datSpell.manaRequired) return;

        var pos = { x: pkg.getByte(), y: pkg.getByte() };
        if (pos.x < 0 || pos.x > 100 || pos.y < 0 || pos.y > 100) return;

        var tileSelected = vars.mapData[user.map][pos.y][pos.x];
        if (!tileSelected.id) tileSelected = vars.mapData[user.map][pos.y + 1][pos.x];

        if (tileSelected.id) {
            var pjSelected = vars.personajes[tileSelected.id] || vars.npcs[tileSelected.id];
            if (!pjSelected || pjSelected.dead) return;

            var dmg = pjSelected.isNpc ? game.userSpellNpc(ws.id, pjSelected.id, idSpell) : game.userSpellUser(ws.id, pjSelected.id, idSpell);
            if (dmg !== 0) {
                user.mana -= datSpell.manaRequired;
                game.loopArea(ws, function(client) {
                    if (!client.isNpc) {
                        handleProtocol.animFX(tileSelected.id, datSpell.fxGrh, vars.clients[client.id]);
                        handleProtocol.playSound(tileSelected.id, datSpell.wav, vars.clients[client.id]);
                        handleProtocol.dialog(ws.id, datSpell.palabrasMagicas, '', '#E69500', 0, vars.clients[client.id]);
                    }
                });
                handleProtocol.updateMana(user.mana, ws);
                respawn.muere(ws, tileSelected.id);
            }
        }
    } catch (err) {
        funct.dumpError(err);
    }
}

module.exports = protocol;
