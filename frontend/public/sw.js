// 알림만 맡는다. 화면이나 개인 기록을 따로 저장해 두지 않는다
self.addEventListener('push', (e) => { let text = '새 알림이 있습니다'; try { text = e.data.json().text || text; } catch { /* 기본 문구를 쓴다 */ } e.waitUntil(self.registration.showNotification('보증금 노트', { body: text, tag: text })); });
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(clients.openWindow('/notices')); });
