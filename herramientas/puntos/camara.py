"""
Recupera la cámara de un 360° «de plato giratorio» (36 fotos, 10° cada una)
siguiendo puntos entre fotos (OpenCV) y ajustando a la vez un modelo de cámara
y los puntos en 3D (mínimos cuadrados). Con la cámara, un punto marcado en UNA
foto se puede situar en las 36 (ver puntos.py).

Uso (desde la carpeta del proyecto):
    python herramientas/puntos/camara.py <carpeta_maquina> [capa ...]
    p. ej.  python herramientas/puntos/camara.py 03_cyclone_iqf exterior ventilacion

Sale herramientas/puntos/camaras/<carpeta>.json. Tarda 1-3 minutos por máquina.
Solo hay que repetirlo si se vuelven a renderizar las fotos de la máquina.
Necesita: pip install opencv-python scipy numpy
"""
import json
import sys
import time
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import least_squares
from scipy.sparse import lil_matrix

AQUI = Path(__file__).resolve().parent
FOTOS = AQUI.parents[1] / "assets" / "maquinas"
CAMARAS = AQUI / "camaras"
ANCHO = 1280          # se trabaja a este ancho (las posiciones se guardan de 0 a 1)
N = 36
PASO = 2 * np.pi / N


def fotos(carpeta, capa):
    d = FOTOS / carpeta / (capa or "") / "web" / "grande"
    ims = [cv2.imread(str(d / f"{i:04d}.webp"), cv2.IMREAD_UNCHANGED) for i in range(1, N + 1)]
    h0, w0 = ims[0].shape[:2]
    return [cv2.resize(im, (ANCHO, round(h0 * ANCHO / w0)), interpolation=cv2.INTER_AREA) for im in ims]


def seguimientos(ims):
    """Pistas de puntos: [(foto, x, y), ...]. Sigue cada punto de una foto a la siguiente (36 → 1 incluida)."""
    grises, mascaras = [], []
    for im in ims:
        alfa = im[..., 3] if im.shape[2] == 4 else np.full(im.shape[:2], 255, np.uint8)
        rgb = im[..., :3].astype(np.float32) * (alfa[..., None] / 255.0)
        grises.append(cv2.cvtColor(rgb.astype(np.uint8), cv2.COLOR_BGR2GRAY))
        mascaras.append(cv2.erode((alfa > 200).astype(np.uint8) * 255, np.ones((7, 7), np.uint8)))
    lk = dict(winSize=(25, 25), maxLevel=4, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 0.01))
    pistas, vivas = [], []
    for k in range(N + 6):   # algo más de una vuelta, para cerrar las pistas que pasan por la foto 36 → 1
        a, b = k % N, (k + 1) % N
        if k < N:   # puntos nuevos donde no hay
            mascara = mascaras[a].copy()
            for t in vivas:
                _, x, y = pistas[t][-1]
                cv2.circle(mascara, (int(x), int(y)), 10, 0, -1)
            nuevos = cv2.goodFeaturesToTrack(grises[a], maxCorners=250, qualityLevel=0.01, minDistance=10, mask=mascara, blockSize=7)
            if nuevos is not None:
                for x, y in nuevos.reshape(-1, 2):
                    pistas.append([(k, float(x), float(y))])
                    vivas.append(len(pistas) - 1)
        if not vivas:
            continue
        p0 = np.array([pistas[t][-1][1:] for t in vivas], np.float32).reshape(-1, 1, 2)
        p1, st1, _ = cv2.calcOpticalFlowPyrLK(grises[a], grises[b], p0, None, **lk)
        p0b, st2, _ = cv2.calcOpticalFlowPyrLK(grises[b], grises[a], p1, None, **lk)
        error = np.linalg.norm(p0 - p0b, axis=2).ravel()   # ida y vuelta: si no vuelve al mismo sitio, se descarta
        siguen = []
        for j, t in enumerate(vivas):
            x, y = p1[j, 0]
            dentro = 0 <= x < grises[b].shape[1] and 0 <= y < grises[b].shape[0] and mascaras[b][int(y), int(x)] > 0
            if st1[j] and st2[j] and error[j] < 0.8 and dentro and len(pistas[t]) < N:
                pistas[t].append((k + 1, float(x), float(y)))
                siguen.append(t)
        vivas = siguen
    return [p for p in pistas if len(p) >= 4]


def proyecta(cam, P, theta):
    """cam = [F, elevación, giro, cx, cy, desplazamiento del eje]; P = (n,3) puntos; theta = ángulo de cada uno.
    Devuelve (n,3): x, y en la foto (px a ANCHO) y la distancia a la cámara."""
    F, e, rho, cx, cy, ax = cam
    D = 10.0
    X, Y, Z = P[:, 0], P[:, 1], P[:, 2]
    c, s = np.cos(theta), np.sin(theta)
    Xr = X * c + Z * s + ax
    Zr = -X * s + Z * c
    Yr = Y
    # cámara a distancia D, alzada un ángulo e, mirando al centro
    xc = Xr
    yc = Yr * np.cos(e) - Zr * np.sin(e)
    zc = D - (Yr * np.sin(e) + Zr * np.cos(e))
    u = F * xc / zc
    v = -F * yc / zc
    cr, sr = np.cos(rho), np.sin(rho)
    return np.stack([cx + u * cr - v * sr, cy + u * sr + v * cr, zc], -1)


def ajusta(pistas, W, H, sentido):
    obs = np.array([(i, f, x, y) for i, p in enumerate(pistas) for (f, x, y) in p], np.float64)
    idx = obs[:, 0].astype(int)
    theta = sentido * obs[:, 1] * PASO
    uv = obs[:, 2:4]
    n = len(pistas)
    cam0 = np.array([1.4 * W, np.radians(25), 0.0, W / 2, H / 2, 0.0])
    # Puntos iniciales: su primera observación, en el plano del eje de giro.
    P0 = np.zeros((n, 3))
    F, e = cam0[0], cam0[1]
    for i, p in enumerate(pistas):
        f, x, y = p[0]
        xc = (x - W / 2) * 10 / F
        yc = -(y - H / 2) * 10 / F
        Yr, Zr, Xr = yc * np.cos(e), -yc * np.sin(e), xc
        t = sentido * f * PASO
        P0[i] = [Xr * np.cos(t) - Zr * np.sin(t), Yr, Xr * np.sin(t) + Zr * np.cos(t)]
    x0 = np.concatenate([cam0, P0.ravel()])

    def residuos(x):
        pr = proyecta(x[:6], x[6:].reshape(-1, 3)[idx], theta)
        return (pr[:, :2] - uv).ravel()

    m = len(obs)
    A = lil_matrix((2 * m, 6 + 3 * n), dtype=int)
    r = np.arange(m)
    A[:, :6] = 1
    for k in range(3):
        A[2 * r, 6 + 3 * idx + k] = 1
        A[2 * r + 1, 6 + 3 * idx + k] = 1
    res = least_squares(residuos, x0, jac_sparsity=A, loss="soft_l1", f_scale=1.5, x_scale="jac", max_nfev=300)
    error = np.linalg.norm(np.abs(residuos(res.x)).reshape(-1, 2), axis=1)
    return res, error, idx


def main():
    carpeta = sys.argv[1]
    capas = sys.argv[2:] or [None]
    t0 = time.time()
    todas, capa_de = [], []
    for capa in capas:
        ims = fotos(carpeta, capa)
        p = seguimientos(ims)
        print(f"{capa or 'base'}: {len(p)} pistas ({time.time() - t0:.0f} s)")
        todas += p
        capa_de += [capa] * len(p)
    H, W = ims[0].shape[:2]
    mejor = None
    for sentido in (1, -1):   # no se sabe hacia dónde gira el render: se prueban los dos
        res, error, idx = ajusta(todas, W, H, sentido)
        print(f"sentido {sentido:+d}: error mediano {np.median(error):.2f} px ({time.time() - t0:.0f} s)")
        if mejor is None or np.median(error) < mejor[1]:
            mejor = (sentido, np.median(error), idx, error)
    sentido, mediano, idx, error = mejor
    # Segunda pasada sin las pistas malas.
    malas = set(idx[error > 4 * max(mediano, 0.5)])
    limpias = [p for i, p in enumerate(todas) if i not in malas]
    capa_limpias = [c for i, c in enumerate(capa_de) if i not in malas]
    res, error, idx = ajusta(limpias, W, H, sentido)
    cam = res.x[:6]
    print(f"final: {len(limpias)} pistas, error mediano {np.median(error):.2f} px (bien si es < 1 px)")
    CAMARAS.mkdir(exist_ok=True)
    json.dump({"carpeta": carpeta, "capas": capas, "sentido": sentido, "cam": cam.tolist(), "ancho": W, "alto": H,
               "puntos": np.round(res.x[6:].reshape(-1, 3), 5).tolist(), "capa_punto": capa_limpias,
               "error_mediano": float(np.median(error))},
              open(CAMARAS / f"{carpeta}.json", "w"))


if __name__ == "__main__":
    main()
