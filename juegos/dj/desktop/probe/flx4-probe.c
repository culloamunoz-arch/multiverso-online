/*
 * flx4-probe · prueba nativa de CoreAudio para la DDJ-FLX4 (macOS)
 *
 * No forma parte de DECKS. Sirve para obtener EVIDENCIA sobre el acceso multicanal:
 *   1) ¿cuántos canales de salida declara el dispositivo (HAL de CoreAudio)?
 *   2) ¿qué ve una unidad AUHAL (lo que usan apps como Chromium)? ¿cuántos canales y qué disposición?
 *   3) ¿suena cada canal 1..N por donde debe? (tono por canal, tú dices dónde lo oyes)
 *
 * Uso:   ./flx4-probe            (busca una salida con "FLX4" o "DDJ" en el nombre)
 *        ./flx4-probe "Nombre"   (otro dispositivo)
 * Genera flx4-probe-report.txt en la carpeta actual.
 * Baja el volumen de monitores y audífonos antes: los tonos son suaves, pero igual.
 */
#include <CoreAudio/CoreAudio.h>
#include <AudioToolbox/AudioToolbox.h>
#include <CoreFoundation/CoreFoundation.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <unistd.h>
#include <stdarg.h>

#ifndef kAudioObjectPropertyElementMain
#define kAudioObjectPropertyElementMain kAudioObjectPropertyElementMaster
#endif

static FILE *rep = NULL;
static void out(const char *fmt, ...) {
  va_list a; va_start(a, fmt); vprintf(fmt, a); va_end(a);
  if (rep) { va_start(a, fmt); vfprintf(rep, fmt, a); va_end(a); fflush(rep); }
}

static void cfs(CFStringRef s, char *buf, size_t n) {
  buf[0] = 0;
  if (s) CFStringGetCString(s, buf, (CFIndex)n, kCFStringEncodingUTF8);
}

static AudioObjectPropertyAddress addr(AudioObjectPropertySelector sel, AudioObjectPropertyScope sc) {
  AudioObjectPropertyAddress a = { sel, sc, kAudioObjectPropertyElementMain };
  return a;
}

static void devString(AudioDeviceID d, AudioObjectPropertySelector sel, char *buf, size_t n) {
  AudioObjectPropertyAddress a = addr(sel, kAudioObjectPropertyScopeGlobal);
  CFStringRef s = NULL; UInt32 sz = sizeof(s);
  buf[0] = 0;
  if (AudioObjectGetPropertyData(d, &a, 0, NULL, &sz, &s) == noErr && s) { cfs(s, buf, n); CFRelease(s); }
}

static UInt32 outChannels(AudioDeviceID d) {
  AudioObjectPropertyAddress a = addr(kAudioDevicePropertyStreamConfiguration, kAudioObjectPropertyScopeOutput);
  UInt32 sz = 0, n = 0;
  if (AudioObjectGetPropertyDataSize(d, &a, 0, NULL, &sz) != noErr || sz == 0) return 0;
  AudioBufferList *bl = (AudioBufferList *)malloc(sz);
  if (AudioObjectGetPropertyData(d, &a, 0, NULL, &sz, bl) == noErr)
    for (UInt32 i = 0; i < bl->mNumberBuffers; i++) n += bl->mBuffers[i].mNumberChannels;
  free(bl);
  return n;
}

static void printLayout(const char *title, AudioChannelLayout *l) {
  if (!l) { out("  %s: (no disponible)\n", title); return; }
  out("  %s: etiqueta=0x%08X canales=%u bitmap=0x%X descripciones=%u\n", title,
      (unsigned)l->mChannelLayoutTag, (unsigned)AudioChannelLayoutTag_GetNumberOfChannels(l->mChannelLayoutTag),
      (unsigned)l->mChannelBitmap, (unsigned)l->mNumberChannelDescriptions);
  for (UInt32 i = 0; i < l->mNumberChannelDescriptions; i++)
    out("     canal %u: etiqueta=%u\n", i + 1, (unsigned)l->mChannelDescriptions[i].mChannelLabel);
}

static void devLayout(AudioDeviceID d) {
  AudioObjectPropertyAddress a = addr(kAudioDevicePropertyPreferredChannelLayout, kAudioObjectPropertyScopeOutput);
  UInt32 sz = 0;
  if (AudioObjectGetPropertyDataSize(d, &a, 0, NULL, &sz) != noErr || sz == 0) { printLayout("Disposición preferida del dispositivo", NULL); return; }
  AudioChannelLayout *l = (AudioChannelLayout *)malloc(sz);
  if (AudioObjectGetPropertyData(d, &a, 0, NULL, &sz, l) == noErr) printLayout("Disposición preferida del dispositivo", l);
  else printLayout("Disposición preferida del dispositivo", NULL);
  free(l);
}

static void streams(AudioDeviceID d) {
  AudioObjectPropertyAddress a = addr(kAudioDevicePropertyStreams, kAudioObjectPropertyScopeOutput);
  UInt32 sz = 0;
  if (AudioObjectGetPropertyDataSize(d, &a, 0, NULL, &sz) != noErr) return;
  UInt32 n = sz / sizeof(AudioStreamID);
  AudioStreamID *ids = (AudioStreamID *)malloc(sz);
  if (AudioObjectGetPropertyData(d, &a, 0, NULL, &sz, ids) == noErr) {
    out("  Streams de salida: %u\n", (unsigned)n);
    for (UInt32 i = 0; i < n; i++) {
      AudioStreamBasicDescription f; UInt32 fs = sizeof(f);
      AudioObjectPropertyAddress fa = addr(kAudioStreamPropertyVirtualFormat, kAudioObjectPropertyScopeGlobal);
      if (AudioObjectGetPropertyData(ids[i], &fa, 0, NULL, &fs, &f) == noErr)
        out("    stream %u: %.0f Hz, %u canales, %u bits, flags=0x%X%s\n", (unsigned)i, f.mSampleRate,
            (unsigned)f.mChannelsPerFrame, (unsigned)f.mBitsPerChannel, (unsigned)f.mFormatFlags,
            (f.mFormatFlags & kAudioFormatFlagIsNonInterleaved) ? " (no intercalado)" : " (intercalado)");
    }
  }
  free(ids);
}

/* lo que ve una unidad AUHAL (la vía que usan las apps) */
static UInt32 auhalView(AudioDeviceID dev) {
  AudioComponentDescription desc = { kAudioUnitType_Output, kAudioUnitSubType_HALOutput, kAudioUnitManufacturer_Apple, 0, 0 };
  AudioComponent comp = AudioComponentFindNext(NULL, &desc);
  AudioUnit au = NULL; UInt32 ch = 0;
  if (!comp || AudioComponentInstanceNew(comp, &au) != noErr) { out("  AUHAL: no pude crear la unidad\n"); return 0; }
  if (AudioUnitSetProperty(au, kAudioOutputUnitProperty_CurrentDevice, kAudioUnitScope_Global, 0, &dev, sizeof(dev)) != noErr) {
    out("  AUHAL: no pude fijar el dispositivo\n"); AudioComponentInstanceDispose(au); return 0; }
  AudioStreamBasicDescription f; UInt32 sz = sizeof(f);
  if (AudioUnitGetProperty(au, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 0, &f, &sz) == noErr)
    out("  AUHAL, formato del dispositivo (salida de la unidad, elemento 0): %.0f Hz, %u canales\n", f.mSampleRate, (unsigned)f.mChannelsPerFrame);
  sz = sizeof(f);
  if (AudioUnitGetProperty(au, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Input, 0, &f, &sz) == noErr) {
    ch = f.mChannelsPerFrame;
    out("  AUHAL, formato que la app debe entregar (entrada de la unidad): %.0f Hz, %u canales\n", f.mSampleRate, (unsigned)ch);
  }
  UInt32 ls = 0; Boolean w = 0;
  if (AudioUnitGetPropertyInfo(au, kAudioUnitProperty_AudioChannelLayout, kAudioUnitScope_Input, 0, &ls, &w) == noErr && ls > 0) {
    AudioChannelLayout *l = (AudioChannelLayout *)malloc(ls);
    if (AudioUnitGetProperty(au, kAudioUnitProperty_AudioChannelLayout, kAudioUnitScope_Input, 0, l, &ls) == noErr) printLayout("AUHAL, disposición de canales", l);
    free(l);
  } else out("  AUHAL, disposición de canales: (no disponible)\n");
  AudioComponentInstanceDispose(au);
  return ch;
}

/* ---- generador de tono por canal ---- */
typedef struct { volatile int mask; volatile double freq; double phase; double sr; double gain; } Tone;
static Tone T = { 0, 440.0, 0, 48000.0, 0.0 };

static OSStatus ioProc(AudioObjectID d, const AudioTimeStamp *n, const AudioBufferList *in, const AudioTimeStamp *it,
                       AudioBufferList *o, const AudioTimeStamp *ot, void *ctx) {
  (void)d; (void)n; (void)in; (void)it; (void)ot; (void)ctx;
  int mask = T.mask; double f = T.freq, inc = 2.0 * M_PI * f / T.sr, target = mask ? 0.07 : 0.0;
  UInt32 chBase = 0, frames = 0;
  for (UInt32 b = 0; b < o->mNumberBuffers; b++) {
    UInt32 nc = o->mBuffers[b].mNumberChannels; if (!nc) continue;
    float *p = (float *)o->mBuffers[b].mData;
    frames = o->mBuffers[b].mDataByteSize / (nc * (UInt32)sizeof(float));
    double ph = T.phase, g = T.gain;
    for (UInt32 i = 0; i < frames; i++) {
      g += (target - g) * 0.002;
      float s = (float)(sin(ph) * g); ph += inc; if (ph > 2.0 * M_PI) ph -= 2.0 * M_PI;
      for (UInt32 c = 0; c < nc; c++) p[i * nc + c] = (mask & (1 << (chBase + c))) ? s : 0.0f;
    }
    if (b == o->mNumberBuffers - 1) { T.phase = ph; T.gain = g; }
    chBase += nc;
  }
  return noErr;
}

static int ask(const char *q) {
  char line[64];
  out("%s [m = monitores/parlantes, a = audífonos, n = nada, o = otro]: ", q);
  fflush(stdout);
  if (!fgets(line, sizeof(line), stdin)) return 'n';
  int c = line[0]; if (c >= 'A' && c <= 'Z') c += 32;
  if (rep) fprintf(rep, "%c\n", c);
  return c;
}

int main(int argc, char **argv) {
  const char *want = argc > 1 ? argv[1] : NULL;
  rep = fopen("flx4-probe-report.txt", "w");
  out("== flx4-probe · CoreAudio ==\n\n");

  AudioObjectPropertyAddress a = addr(kAudioHardwarePropertyDevices, kAudioObjectPropertyScopeGlobal);
  UInt32 sz = 0;
  AudioObjectGetPropertyDataSize(kAudioObjectSystemObject, &a, 0, NULL, &sz);
  UInt32 n = sz / sizeof(AudioDeviceID);
  AudioDeviceID *devs = (AudioDeviceID *)malloc(sz);
  AudioObjectGetPropertyData(kAudioObjectSystemObject, &a, 0, NULL, &sz, devs);
  AudioDeviceID defOut = 0; UInt32 ds = sizeof(defOut);
  AudioObjectPropertyAddress da = addr(kAudioHardwarePropertyDefaultOutputDevice, kAudioObjectPropertyScopeGlobal);
  AudioObjectGetPropertyData(kAudioObjectSystemObject, &da, 0, NULL, &ds, &defOut);

  AudioDeviceID flx = 0;
  out("Dispositivos de audio con salida:\n");
  for (UInt32 i = 0; i < n; i++) {
    UInt32 c = outChannels(devs[i]); if (!c) continue;
    char name[256], uid[256]; devString(devs[i], kAudioObjectPropertyName, name, sizeof(name));
    devString(devs[i], kAudioDevicePropertyDeviceUID, uid, sizeof(uid));
    out("  - %s  [%u canales]%s\n", name, (unsigned)c, devs[i] == defOut ? "  (salida predeterminada del sistema)" : "");
    int hit = want ? (strstr(name, want) != NULL) : (strstr(name, "FLX4") || strstr(name, "DDJ"));
    if (hit && !flx) flx = devs[i];
  }
  free(devs);
  if (!flx) { out("\nNo encontré el dispositivo. Conecta la FLX4 por USB, enciéndela y vuelve a ejecutar (o pasa parte del nombre como argumento).\n"); if (rep) fclose(rep); return 1; }

  char name[256]; devString(flx, kAudioObjectPropertyName, name, sizeof(name));
  Float64 rate = 0; UInt32 rs = sizeof(rate);
  AudioObjectPropertyAddress ra = addr(kAudioDevicePropertyNominalSampleRate, kAudioObjectPropertyScopeGlobal);
  AudioObjectGetPropertyData(flx, &ra, 0, NULL, &rs, &rate);
  UInt32 hal = outChannels(flx);
  out("\nProbando: %s\n  Canales de salida (HAL): %u · frecuencia nominal: %.0f Hz · es la predeterminada del sistema: %s\n", name, (unsigned)hal, rate, flx == defOut ? "sí" : "no");
  streams(flx);
  devLayout(flx);
  UInt32 au = auhalView(flx);
  out("\nRESUMEN: HAL=%u canales · AUHAL=%u canales\n", (unsigned)hal, (unsigned)au);
  if (hal < 2) { out("El dispositivo no tiene salida utilizable.\n"); if (rep) fclose(rep); return 1; }

  out("\nPrueba de sonido: baja el volumen de tus parlantes y audífonos. Cada tono dura unos segundos.\nPresiona Enter para empezar...");
  fflush(stdout); { char l[8]; if (!fgets(l, sizeof(l), stdin)) return 0; }

  T.sr = rate > 0 ? rate : 48000.0;
  AudioDeviceIOProcID pid = NULL;
  if (AudioDeviceCreateIOProcID(flx, ioProc, NULL, &pid) != noErr || AudioDeviceStart(flx, pid) != noErr) {
    out("No pude iniciar la reproducción en el dispositivo.\n"); if (rep) fclose(rep); return 1; }

  const char *label[] = { "canal 1 (MASTER L)", "canal 2 (MASTER R)", "canal 3 (PHONES L)", "canal 4 (PHONES R)" };
  UInt32 test = hal < 4 ? hal : 4;
  out("\nResultados (m = lo oyes en los monitores/parlantes, a = en los audífonos, n = en ninguno):\n");
  for (UInt32 c = 0; c < test; c++) {
    T.freq = 330.0 + 110.0 * c; T.mask = 1 << c;
    out("\n>> Sonando %s...\n", label[c]); fflush(stdout);
    sleep(2);
    int r = ask("¿Dónde lo oyes?");
    T.mask = 0; usleep(300000);
    out("   %s -> %c\n", label[c], r);
  }
  T.mask = 0; usleep(300000);
  AudioDeviceStop(flx, pid); AudioDeviceDestroyIOProcID(flx, pid);
  out("\nListo. Copia el contenido de flx4-probe-report.txt (o de esta ventana) y pégalo en el chat.\n");
  if (rep) { char cwd[1024]; if (getcwd(cwd, sizeof(cwd))) printf("Informe guardado en: %s/flx4-probe-report.txt\n", cwd); fclose(rep); }
  return 0;
}
