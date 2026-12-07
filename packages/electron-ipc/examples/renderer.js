import { createRendererRequest, IPC_TYPES } from '@lopsta/electron-ipc';

const response = await window.lopsta.ipc.invoke(createRendererRequest({
    route: 'app.getInfo',
    type: IPC_TYPES.QUERY,
    payload: {}
}));

const unsubscribe = window.lopsta.ipc.subscribe('job.progress', message => {
    console.log(message.PAYLOAD);
});

// later: unsubscribe();
