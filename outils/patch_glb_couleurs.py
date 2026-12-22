"""Ajoute baseColorFactor aux materiaux d'un GLB qui n'en ont pas (couleurs procedurales perdues a l'export).
Usage : python patch_glb_couleurs.py in.glb couleurs.json out.glb
couleurs.json : blender -b copie.blend --python blender_couleurs_materiaux.py -- couleurs.json  (lecture seule, rien n'est sauvegarde)"""
import json, struct, sys
src, cj, dst = sys.argv[1:4]
cols = json.load(open(cj))
d = open(src, 'rb').read()
l = struct.unpack('<I', d[12:16])[0]
j = json.loads(d[20:20+l])
n = 0
for m in j['materials']:
    p = m.setdefault('pbrMetallicRoughness', {})
    if 'baseColorFactor' not in p and m.get('name') in cols:
        c = cols[m['name']]; p['baseColorFactor'] = [c[0], c[1], c[2], 1.0]; n += 1
js = json.dumps(j, separators=(',', ':')).encode()
js += b' ' * ((4 - len(js) % 4) % 4)
rest = d[20+l:]
out = d[:12] + struct.pack('<I', len(js)) + d[16:20] + js + rest
out = out[:8] + struct.pack('<I', len(out)) + out[12:]
open(dst, 'wb').write(out)
print(n, 'materiaux colores')
