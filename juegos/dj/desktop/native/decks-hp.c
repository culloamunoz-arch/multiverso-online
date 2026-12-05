/*
 * decks-hp · puente nativo de audífonos para DECKS (macOS, CoreAudio)
 *
 * Lee por stdin audio estéreo float32 intercalado y lo reproduce en un PAR de canales de la salida
 * indicada (por defecto los canales 3-4 de la DDJ-FLX4 = PHONES L/R), dejando mudos los demás.
 * Chromium/Electron solo abre 2 canales de la FLX4 (monitores 1-2); este ayudante abre el mismo
 * dispositivo con sus 4 canales y escribe solo 3-4. CoreAudio mezcla ambos clientes.
 *
 * Uso: decks-hp <parte-del-nombre> <canal-inicial-base-0> <frecuencia-de-entrada>
 *      decks-hp FLX4 2 48000
 * Estado por stderr: "READY ..." al empezar, "ERROR ..." si falla. Termina al cerrarse stdin.
 */
#include <CoreAudio/CoreAudio.h>
#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>

#ifndef kAudioObjectPropertyElementMain
#define kAudioObjectPropertyElementMain kAudioObjectPropertyElementMaster
#endif

#define RING 65536 /* cuadros estéreo (~1,3 s) */
static float ring[RING * 2];
static _Atomic unsigned long wr = 0, rd = 0;
static double srcRate = 48000.0, devRate = 44100.0, frac = 0.0;
static UInt32 firstCh = 2;
static int primed = 0;
static unsigned long prefill = 2400, maxFill = 12000;
static float tl[16384], tr[16384];

static AudioObjectPropertyAddress addr(AudioObjectPropertySelector s, AudioObjectPropertyScope sc) {
  AudioObjectPropertyAddress a = { s, sc, kAudioObjectPropertyElementMain };
  return a;
}

static UInt32 outChannels(AudioDeviceID d) {
  AudioObjectPropertyAddress a = addr(kAudioDevicePropertyStreamConfiguration, kAudioObjectPropertyScopeOutput);
  UInt32 sz = 0, n = 0;
  if (AudioObjectGetPropertyDataSize(d, &a, 0, NULL, &sz) != noErr || !sz) return 0;
  AudioBufferList *bl = (AudioBufferList *)malloc(sz);
  if (AudioObjectGetPropertyData(d, &a, 0, NULL, &sz, bl) == noErr)
    for (UInt32 i = 0; i < bl->mNumberBuffers; i++) n += bl->mBuffers[i].mNumberChannels;
  free(bl);
  return n;
}

static void devName(AudioDeviceID d, char *buf, size_t n) {
  AudioObjectPropertyAddress a = addr(kAudioObjectPropertyName, kAudioObjectPropertyScopeGlobal);
  CFStringRef s = NULL; UInt32 sz = sizeof(s);
  buf[0] = 0;
  if (AudioObjectGetPropertyData(d, &a, 0, NULL, &sz, &s) == noErr && s) {
    CFStringGetCString(s, buf, (CFIndex)n, kCFStringEncodingUTF8);
    CFRelease(s);
  }
}

/* hilo lector: stdin -> anillo */
static void *reader(void *arg) {
  (void)arg;
  unsigned char buf[8192], carry[8]; size_t cn = 0;
  for (;;) {
    ssize_t n = read(0, buf, sizeof(buf));
    if (n <= 0) break;
    size_t off = 0;
    while (off < (size_t)n) { /* reconstruir cuadros de 8 bytes (L,R) */
      size_t need = 8 - cn, take = (size_t)n - off < need ? (size_t)n - off : need;
      memcpy(carry + cn, buf + off, take); cn += take; off += take;
      if (cn == 8) {
        unsigned long w = atomic_load(&wr), r = atomic_load(&rd);
        if (w - r < RING - 1) {
          memcpy(&ring[(w % RING) * 2], carry, 8);
          atomic_store(&wr, w + 1);
        }
        cn = 0;
      }
    }
  }
  _exit(0); /* stdin cerrado: salir */
  return NULL;
}

static OSStatus ioProc(AudioObjectID d, const AudioTimeStamp *n, const AudioBufferList *in, const AudioTimeStamp *it,
                       AudioBufferList *o, const AudioTimeStamp *ot, void *ctx) {
  (void)d; (void)n; (void)in; (void)it; (void)ot; (void)ctx;
  if (!o->mNumberBuffers) return noErr;
  UInt32 frames = o->mBuffers[0].mNumberChannels ? o->mBuffers[0].mDataByteSize / (o->mBuffers[0].mNumberChannels * (UInt32)sizeof(float)) : 0;
  if (frames > 16384) frames = 16384;
  double ratio = srcRate / devRate;
  unsigned long r = atomic_load(&rd);
  for (UInt32 i = 0; i < frames; i++) {
    unsigned long w = atomic_load(&wr), avail = w - r;
    if (!primed) { if (avail >= prefill) primed = 1; }
    else if (avail < 2) { primed = 0; frac = 0.0; }
    if (primed && avail > maxFill) { r = w - prefill; frac = 0.0; avail = prefill; } /* demasiado retraso: saltar */
    if (primed) {
      const float *a = &ring[(r % RING) * 2], *b = &ring[((r + 1) % RING) * 2];
      float f = (float)frac;
      tl[i] = a[0] + (b[0] - a[0]) * f;
      tr[i] = a[1] + (b[1] - a[1]) * f;
      frac += ratio;
      while (frac >= 1.0) { frac -= 1.0; r++; }
    } else { tl[i] = 0.0f; tr[i] = 0.0f; }
  }
  atomic_store(&rd, r);
  UInt32 base = 0;
  for (UInt32 b = 0; b < o->mNumberBuffers; b++) {
    UInt32 nc = o->mBuffers[b].mNumberChannels; if (!nc) continue;
    float *p = (float *)o->mBuffers[b].mData;
    UInt32 fr = o->mBuffers[b].mDataByteSize / (nc * (UInt32)sizeof(float)); if (fr > frames) fr = frames;
    memset(p, 0, o->mBuffers[b].mDataByteSize);
    for (UInt32 c = 0; c < nc; c++) {
      UInt32 g = base + c;
      if (g == firstCh) for (UInt32 i = 0; i < fr; i++) p[i * nc + c] = tl[i];
      else if (g == firstCh + 1) for (UInt32 i = 0; i < fr; i++) p[i * nc + c] = tr[i];
    }
    base += nc;
  }
  return noErr;
}

int main(int argc, char **argv) {
  const char *want = argc > 1 ? argv[1] : "FLX4";
  firstCh = argc > 2 ? (UInt32)atoi(argv[2]) : 2;
  srcRate = argc > 3 ? atof(argv[3]) : 48000.0; if (srcRate < 8000) srcRate = 48000.0;

  AudioObjectPropertyAddress a = addr(kAudioHardwarePropertyDevices, kAudioObjectPropertyScopeGlobal);
  UInt32 sz = 0;
  if (AudioObjectGetPropertyDataSize(kAudioObjectSystemObject, &a, 0, NULL, &sz) != noErr || !sz) { fprintf(stderr, "ERROR no hay dispositivos de audio\n"); return 2; }
  UInt32 n = sz / sizeof(AudioDeviceID);
  AudioDeviceID *devs = (AudioDeviceID *)malloc(sz), dev = 0;
  AudioObjectGetPropertyData(kAudioObjectSystemObject, &a, 0, NULL, &sz, devs);
  char name[256] = "";
  for (UInt32 i = 0; i < n && !dev; i++) {
    if (!outChannels(devs[i])) continue;
    char nm[256]; devName(devs[i], nm, sizeof(nm));
    if (strstr(nm, want) || (!strcmp(want, "FLX4") && strstr(nm, "DDJ"))) { dev = devs[i]; strcpy(name, nm); }
  }
  free(devs);
  if (!dev) { fprintf(stderr, "ERROR no encontre la salida '%s'\n", want); return 3; }
  UInt32 ch = outChannels(dev);
  if (ch < firstCh + 2) { fprintf(stderr, "ERROR la salida %s solo tiene %u canales\n", name, (unsigned)ch); return 4; }

  Float64 rate = 0; UInt32 rs = sizeof(rate);
  AudioObjectPropertyAddress ra = addr(kAudioDevicePropertyNominalSampleRate, kAudioObjectPropertyScopeGlobal);
  AudioObjectGetPropertyData(dev, &ra, 0, NULL, &rs, &rate);
  devRate = rate > 0 ? rate : 44100.0;
  prefill = (unsigned long)(srcRate * 0.10); /* 100 ms de colchón */
  maxFill = (unsigned long)(srcRate * 0.35);

  pthread_t th;
  pthread_create(&th, NULL, reader, NULL);
  AudioDeviceIOProcID pid = NULL;
  if (AudioDeviceCreateIOProcID(dev, ioProc, NULL, &pid) != noErr || AudioDeviceStart(dev, pid) != noErr) {
    fprintf(stderr, "ERROR no pude iniciar la salida %s\n", name); return 5; }
  fprintf(stderr, "READY %s canales=%u audifonos=%u-%u frecuencia=%.0f\n", name, (unsigned)ch, (unsigned)firstCh + 1, (unsigned)firstCh + 2, devRate);
  fflush(stderr);
  for (;;) sleep(3600);
  return 0;
}
