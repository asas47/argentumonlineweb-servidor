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

        if (x < 1 || x > 100) {
            return;
        }

        if (y < 1 || y > 100) {
            return;
        }

        var user = vars.personajes[ws.id];

        if (!user) {
            return;
        }

        var pos = {
            x: x,
            y: y
        };

        var objMap = "",
            obj = "";

        if (game.hayObj(user.map, pos)) {

            objMap = game.objMap(user.map, pos);
            obj = vars.datObj[objMap.objIndex];

            if (obj.objType == vars.objType.puerta) {
                game.openDoor(ws.id, pos, objMap, obj);
            }

            handleProtocol.console(obj.name + ' - ' + objMap.amount, 'white', 1, 0, ws);
        } else if (game.hayObj(user.map, {
                x: pos.x + 1,
                y: pos.y
            })) {

            objMap = game.objMap(user.map, {
                x: pos.x + 1,
                y: pos.y
            });

            obj = vars.datObj[objMap.objIndex];

            if (obj.objType == vars.objType.puerta) {
                game.openDoor(ws.id, {
                    x: pos.x + 1,
                    y: pos.y
                }, objMap, obj);
            }

            handleProtocol.console(obj.name + ' - ' + objMap.amount, 'white', 1, 0, ws);
        } else if (game.hayObj(user.map, {
                x: pos.x + 1,
                y: pos.y + 1
            })) {

            objMap = game.objMap(user.map, {
                x: pos.x + 1,
                y: pos.y + 1
            });
            obj = vars.datObj[objMap.objIndex];

            if (obj.objType == vars.objType.puerta) {
                game.openDoor(ws.id, {
                    x: pos.x + 1,
                    y: pos.y + 1
                }, objMap, obj);
            }

            handleProtocol.console(obj.name + ' - ' + objMap.amount, 'white', 1, 0, ws);
        } else if (game.hayObj(user.map, {
                x: pos.x,
                y: pos.y + 1
            })) {

            objMap = game.objMap(user.map, {
                x: pos.x,
                y: pos.y + 1
            });
            obj = vars.datObj[objMap.objIndex];

            if (obj.objType == vars.objType.puerta) {
                game.openDoor(ws.id, {
                    x: pos.x,
                    y: pos.y + 1
                }, objMap, obj);
            }

            handleProtocol.console(obj.name + ' - ' + objMap.amount, 'white', 1, 0, ws);
        }

        var tileSelected = vars.mapData[vars.personajes[ws.id].map][y][x];

        if (!tileSelected.id) {
            tileSelected = vars.mapData[vars.personajes[ws.id].map][y + 1][x];
        }

        if (tileSelected.id) {
            var pjSelected = vars.personajes[tileSelected.id];

            if (!pjSelected) {
                pjSelected = vars.npcs[tileSelected.id];
            }

            if (pjSelected.isNpc && pjSelected.desc) {
                handleProtocol.dialog(tileSelected.id, pjSelected.desc, '', 'white', 0, ws);
            }

            if (pjSelected.isNpc && (pjSelected.npcType === vars.npcType.sacerdote || pjSelected.npcType === vars.npcType.sacerdoteNewbie)) {
                if (user.dead) {
                    game.revivirUsuario(ws.id);
                } else {
                    if (user.hp < user.maxHp) {
                        user.hp = user.maxHp;

                        handleProtocol.updateHP(user.hp, ws);
                    }
                }
            }

            if (pjSelected.isNpc && pjSelected.npcType === vars.npcType.comerciante && !user.dead) {
                user.npcTrade = tileSelected.id;

                var npcTmp = vars.npcs[tileSelected.id];

                if (npcTmp && Math.abs(user.pos.x - npcTmp.pos.x) > 2 || Math.abs(user.pos.y - npcTmp.pos.y) > 2) {
                    handleProtocol.console('Te encuentras muy lejos para comerciar.', 'white', 1, 0, ws);
                    return;
                }

                handleProtocol.openTrade(ws.id, tileSelected.id, ws);
            }

            var msg = "";

            if (pjSelected.privileges == 1 || pjSelected.privileges == 2) {
                handleProtocol.console('Ves a ' + pjSelected.nameCharacter + ' <AOW Staff>', '#419900', 1, 0, ws);
            } else {
                if (pjSelected.isNpc) {
                    msg = 'Ves a ' + pjSelected.nameCharacter + ' [NPC]';

                    if (pjSelected.maxHp > 0) {
                        msg += ' [Vida: ' + pjSelected.hp + '/' + pjSelected.maxHp + ']';
                    }

                    if (pjSelected.paralizado) {
                        msg += ' [Paralizado]';
                    }

                    if (pjSelected.inmovilizado) {
                        msg += ' [Inmovilizado]';
                    }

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

                    if (vars.personajes[ws.id].privileges == 1) {
                        msg += ' - [Aciertos: ' + pjSelected.spellsAcertados + ' | Errados: ' + pjSelected.spellsErrados + ' | Porcentaje de aciertos: ' + (pjSelected.spellsAcertados * 100 / (pjSelected.spellsErrados + pjSelected.spellsAcertados)) + '%]';
                    }

                    handleProtocol.console(msg, color, 1, 0, ws);
                }
            }
        }
    } catch (err) {
        funct.dumpError(err);
    }
}

function useItem(ws) {
    try {
        var idPos = pkg.getInt();

        game.useItem(ws, idPos);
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
        var idPos = pkg.getInt();
        var cant = pkg.getShort();

        game.tirarItem(ws, idPos, cant);
    } catch (err) {
        funct.dumpError(err);
    }
}

function equiparItem(ws) {
    try {
        var idPos = pkg.getInt();
        var propertiesItem = "";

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
            var idItem = itemInventary.idItem;
            var item = vars.datObj[idItem];

            switch (item.objType) {
                case vars.objType.armaduras: //Ropa
