export const remindersKey = 'reminders.v1';
export const reminderPrefix = 'ronova-reminder:';

export function makeReminder({ id, title, when }, now) {
  const cleanTitle = title.trim();
  if (!cleanTitle || cleanTitle.length > 120 || !Number.isSafeInteger(when)
      || when < now + 60_000 || when > now + 365 * 86_400_000) {
    throw new Error('Choose a name and a time one minute to one year from now.');
  }
  return { id, title: cleanTitle, when, completedAt: null };
}

export function completeDue(reminders, now) {
  const due = [];
  const next = reminders.map((reminder) => {
    if (reminder.completedAt !== null || reminder.when > now) return reminder;
    due.push(reminder);
    return { ...reminder, completedAt: now };
  });
  return { due, next };
}
