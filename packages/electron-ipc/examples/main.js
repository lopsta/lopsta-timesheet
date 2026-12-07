import { ipcMain, BrowserWindow } from 'electron';
import {
    EndpointRegistry,
    EventRegistry,
    EventPublisher,
    IPC_TYPES,
    LopstaIpcMainRuntime,
    TrustedRendererRegistry,
    validators
} from '@lopsta/electron-ipc';

const endpoints = new EndpointRegistry();
endpoints.register({
    route: 'app.getInfo',
    types: [IPC_TYPES.QUERY],
    validateRequest: validators.nullOrEmptyObject,
    validateResponse: value => Boolean(value && typeof value.name === 'string'),
    handler: async () => ({ name: 'Example' })
});

const events = new EventRegistry();
events.register({ route: 'job.progress', validatePayload: () => true });

const trustedRenderers = new TrustedRendererRegistry();
const runtime = new LopstaIpcMainRuntime({ ipcMain, endpointRegistry: endpoints, trustedRenderers });
runtime.register();
const publisher = new EventPublisher({ eventRegistry: events, trustedRenderers });

export function registerWindow(window) {
    trustedRenderers.register(window.webContents, {
        allowedOrigins: ['app://lopsta', 'http://localhost:5173']
    });
}

export async function publishJobProgress(window, jobId, progress) {
    return publisher.publish(window.webContents, {
        route: 'job.progress',
        streamId: jobId,
        correlationId: jobId,
        payload: progress
    });
}
