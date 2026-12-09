import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

/** Writes a Markdown file into the app cache and returns its URI. */
export function writeMarkdown(name: string, content: string): string {
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  file.write(content);
  return file.uri;
}

/** Opens the system share sheet (Save to Files / Drive / Telegram ...) for a file. */
export async function shareFile(uri: string, title: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device");
  }
  await Sharing.shareAsync(uri, {
    mimeType: "text/markdown",
    dialogTitle: title,
    UTI: "net.daringfireball.markdown",
  });
}
