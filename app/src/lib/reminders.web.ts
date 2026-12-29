// O navegador não marca avisos; eles só existem no celular.
export const remindersAllowed = async () => true;
export const askForReminders = async () => true;
export const rescheduleReminders = async () => {};
export const startReminders = () => () => {};
export const openSoundSettings = async () => false;
