import { ImageFormat, makeImageFromView } from '@shopify/react-native-skia';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const shareFolderName = 'ayah-share';

/** The ref of the card view. RN's View is a function component in this React Native, so the Skia ref type is used instead of `RefObject<View>`. */
export type CardRef = Parameters<typeof makeImageFromView>[0];

/** `taybah-3-13.png`, `taybah-3-13-14.png`. */
export function shareFileName(surah: number, start: number, end: number): string {
  return start === end ? `taybah-${surah}-${start}.png` : `taybah-${surah}-${start}-${end}.png`;
}

/** Captures the view as a PNG in the cache folder `ayah-share/` (older images there are deleted first). Returns its URI. Throws when the capture fails. */
export async function captureAyahImage(ref: CardRef, fileName: string): Promise<string> {
  const image = await makeImageFromView(ref);
  if (!image) {
    throw new Error('capture failed');
  }
  const bytes = image.encodeToBytes(ImageFormat.PNG);
  const dir = new Directory(Paths.cache, shareFolderName);
  if (dir.exists) {
    dir.delete();
  }
  dir.create();
  const file = new File(dir, fileName);
  file.create();
  await file.write(bytes);
  return file.uri;
}

/** Opens the system share sheet with the PNG. Throws when sharing is unavailable. */
export async function shareAyahImage(uri: string, dialogTitle: string): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('sharing unavailable');
  }
  await Sharing.shareAsync(uri, { dialogTitle, mimeType: 'image/png', UTI: 'public.png' });
}
