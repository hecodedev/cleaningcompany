import { File, Paths } from "expo-file-system";
import type { KeyValueStorage } from "./storage-types";

const fileFor = (key: string) => new File(Paths.document, `${key.replace(/[^\w.-]/g, "_")}.json`);

/** Armazenamento local no aparelho. Arquivos evitam o limite de tamanho do AsyncStorage no Android. */
export const deviceStorage: KeyValueStorage = {
  getItem(key) {
    const file = fileFor(key);
    return file.exists ? file.textSync() : null;
  },
  setItem(key, value) {
    const file = fileFor(key);
    if (!file.exists) file.create();
    file.writeSync(value);
  },
};
