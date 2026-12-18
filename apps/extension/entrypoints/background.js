import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { completeDue, reminderPrefix, remindersKey } from '../reminders.js';

async function refreshReminders() {
  await navigator.locks.request(remindersKey, async () => {
    const data = await browser.storage.local.get(remindersKey);
    const reminders = data[remindersKey] ?? [];
    const { due, next } = completeDue(reminders, Date.now());
    if (due.length) {
      await browser.storage.local.set({ [remindersKey]: next });
      if (await browser.permissions.contains({ permissions: ['notifications'] })) {
        for (const reminder of due) {
          await browser.notifications.create(reminderPrefix + reminder.id, {
            type: 'basic', iconUrl: browser.runtime.getURL('/reminder.png'),
            title: 'RoNova reminder', message: reminder.title,
          }).catch(() => undefined);
        }
      }
    }
    const future = new Map(next.filter((item) => item.completedAt === null)
      .map((item) => [reminderPrefix + item.id, item.when]));
    const scheduled = await browser.alarms.getAll();
    for (const alarm of scheduled) {
      if (!alarm.name.startsWith(reminderPrefix)) continue;
      if (!future.has(alarm.name)) await browser.alarms.clear(alarm.name);
      else if (future.get(alarm.name) === alarm.scheduledTime) future.delete(alarm.name);
    }
    for (const [name, when] of future) await browser.alarms.create(name, { when });
  });
}

export default defineBackground(() => {
  const refresh = () => { void refreshReminders().catch(console.error); };
  browser.runtime.onStartup.addListener(refresh);
  browser.runtime.onInstalled.addListener(refresh);
  browser.alarms.onAlarm.addListener(({ name }) => {
    if (name.startsWith(reminderPrefix)) refresh();
  });
  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[remindersKey]) refresh();
  });
});
