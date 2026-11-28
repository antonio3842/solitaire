"""Compile data/*.txt into src/data.js and print validation stats."""
import glob, json, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Coarse groups: categories sharing a group never appear in the same level.
MERGE = {
    'animal': 'ferme savane foret_animal polaire australie_animal compagnie chien chat cheval oiseau rapace oiseau_exo oiseau_mer insecte arachnide reptile amphibien marin aquarium primate felin rongeur bebe_animal nocturne afrique_animal amerique_animal asie_animal montagne_animal carapace noir_animal vol_animal raye bassecour gibier poisson mer_food coquillage viande charcuterie',
    'fruit': 'fruit fruit_sec confiture',
    'legume': 'legume patate tomate',
    'plat': 'plat plat_monde soupe patate_plat crepe oeuf fastfood sushi apero barbecue piquenique pates snack',
    'sucre': 'dessert dessert_monde patisserie gateau biscuit viennoiserie bonbon fete_sucre',
    'boisson': 'boisson the cafe boisson_alc vin',
    'cuisine_obj': 'ustensile couvert vaisselle electromenager',
    'laitier': 'laitier ingredient',
    'pays': 'pays ile outremer',
    'langue': 'langue nationalite',
    'montagne': 'montagne volcan ski',
    'geo_nature': 'paysage biome cote eau',
    'meteo': 'meteo vent nuage catastrophe',
    'espace': 'espace constellation lune planete astro',
    'chimie': 'chimie metal',
    'energie': 'energie carburant',
    'plante': 'plante fleur arbre_fruit',
    'sport': 'sport athle gym',
    'foot': 'foot sport_obj',
    'musique': 'musique danse',
    'fantastique': 'fantastique mythique',
    'conte': 'conte fable',
    'dieu': 'dieu heros',
    'tresor': 'pirate tresor',
    'science': 'science matiere',
    'metier': 'metier metier_bouche grade',
    'vehicule': 'vehicule transport',
    'avion': 'avion aeroport atc',
    'verbe': 'verbe cri cuisson',
    'sigle': 'sigle sigle_info protocole',
    'reseau': 'reseau cyber',
    'sante': 'sdb hygiene pharmacie hopital',
    'corps': 'corps organe os doigt',
    'fete': 'fete noel paques mariage',
    'jeu': 'jeu echecs casino hasard carte_jeu',
    'jouet': 'jouet cour',
    'ecole': 'ecole bureau',
    'accessoire': 'accessoire bijou sac',
    'argent': 'argent banque paiement economie',
    'couleur': 'couleur robe_cheval',
    'mesure': 'mesure meteo_inst',
    'politique': 'politique institution',
    'vacances': 'plage plage_obj vacances voyage camping',
    'i_sport': 'i_sport i_sport2 i_sportif i_action',
    'region_food': 'region_food specialite',
    'spectacle': 'spectacle theatre cirque',
    'roman': 'roman roman_perso moliere litterature',
    'bd': 'bd personnage',
    'jeuvideo': 'jeuvideo',
    'loisir': 'loisir couture',
    'i_nature': 'i_nature i_paysage_b',
    'i_visage': 'i_visage i_visage2 i_visage3',
    'i_meteo': 'i_meteo i_meteo2 i_hiver',
    'i_forme': 'i_forme i_forme2',
    'i_tresor': 'i_tresor i_prix',
    'i_animal': 'i_ferme i_sauvage i_foret i_marin i_oiseau i_insecte i_reptile i_tete i_compagnie i_singe',
    'i_food': 'i_plat i_resto i_viande i_base',
    'i_sucre': 'i_dessert i_sucrerie',
    'i_ciel': 'i_espace i_nuit i_lune',
    'i_fete': 'i_fete i_noel i_halloween',
    'i_lieu': 'i_lieu i_batiment i_paysage',
    'i_fleur': 'i_fleur i_jardin',
}
G = {}
for big, smalls in MERGE.items():
    for s in smalls.split():
        G[s] = big


def norm(s):
    s = unicodedata.normalize('NFD', s.lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    s = s.replace('️', '')
    return re.sub(r"[^a-z0-9 -\U0010ffff]", '', s)


cats, errors, names = [], [], set()
for path in sorted(glob.glob(os.path.join(ROOT, 'data', '*.txt'))):
    for ln, line in enumerate(open(path, encoding='utf-8'), 1):
        line = line.strip()
        if not line:
            continue
        parts = line.split(';')
        if len(parts) != 4 or parts[0] not in ('w', 'i'):
            errors.append(f'{path}:{ln} format'); continue
        t, name, grp, items = parts
        items = [x.strip() for x in items.split(',') if x.strip()]
        if not 3 <= len(items) <= 8:
            errors.append(f'{path}:{ln} {name}: {len(items)} items')
        if len({norm(x) for x in items}) != len(items):
            errors.append(f'{path}:{ln} {name}: duplicate item')
        key = (t, name)
        if key in names:
            errors.append(f'{path}:{ln} duplicate name {name}')
        names.add(key)
        if t == 'w' and any(len(x) > 22 for x in items):
            errors.append(f'{path}:{ln} {name}: item too long ' + str([x for x in items if len(x) > 22]))
        cats.append({'t': t, 'n': name, 'g': G.get(grp, grp), 'w': items})

if errors:
    print('\n'.join(errors)); sys.exit(1)

# conflict lists: categories sharing a normalized item (same type)
by_item = {}
for i, c in enumerate(cats):
    for x in c['w']:
        by_item.setdefault((c['t'], norm(x)), set()).add(i)
conf = [set() for _ in cats]
for ids in by_item.values():
    for a in ids:
        conf[a] |= ids - {a}
out = [[c['t'], c['n'], c['g'], c['w'], sorted(conf[i])] for i, c in enumerate(cats)]
os.makedirs(os.path.join(ROOT, 'www'), exist_ok=True)
with open(os.path.join(ROOT, 'www', 'data.js'), 'w', encoding='utf-8') as f:
    f.write('// Généré par tools/build_data.py — [type, nom, groupe, éléments, conflits]\n')
    f.write('const CATEGORIES = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
w = sum(1 for c in cats if c['t'] == 'w'); i = len(cats) - w
print(f'categories={len(cats)} mots={w} icones={i} elements={sum(len(c["w"]) for c in cats)} groupes={len({c["g"] for c in cats})}')
print('avec conflits:', sum(1 for c in conf if c))
