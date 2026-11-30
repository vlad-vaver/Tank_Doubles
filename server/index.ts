import { Server } from "colyseus";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { TankRoom } from "./rooms/TankRoom";

// Создаём игровой сервер
const gameServer = new Server({
    transport: new WebSocketTransport()
});

// Регистрируем игровую комнату
gameServer.define("tank_room", TankRoom);

// Запускаем сервер
gameServer.listen(2567, "127.0.0.1").then(() => {
    console.log("Game server started on port 2567");
});