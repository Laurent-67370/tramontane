"""Writes the SideStore / AltStore source of the iPhone app: python3 tools/ios-source.py tramontane.ipa apps.json"""
import json, os, sys
from datetime import datetime, timezone
ipa, out = sys.argv[1:]; version = open('dist/version.txt').read().strip()
site, repo = 'https://laurent-67370.github.io/tramontane/', 'https://github.com/Laurent-67370/tramontane'
look = {'iconURL': site + 'icon-180.png', 'tintColor': '#FF5A1F'}
app = {**look, 'name': 'Tramontane', 'bundleIdentifier': 'com.tramontane.game', 'developerName': 'Laurent-67370', 'subtitle': 'Course antigravité en 3D', 'category': 'games',
       'localizedDescription': "Course antigravité en 3D : 16 circuits dans les deux sens, 5 machines, championnats, défi du jour et parties jusqu'à 8 en ligne. Gratuit, sans publicité ni compte. Français, anglais et japonais.",
       'versions': [{'version': version, 'buildVersion': version.split('.')[1], 'date': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'localizedDescription': 'Dernière version du jeu.', 'downloadURL': repo + '/releases/download/ios/tramontane.ipa', 'size': os.path.getsize(ipa), 'minOSVersion': '16.4'}],
       'appPermissions': {'entitlements': [], 'privacy': {'NSPhotoLibraryAddUsageDescription': 'Pour garder vos photos souvenir.', 'NSLocalNetworkUsageDescription': 'Pour jouer avec les personnes connectées au même Wi-Fi.'}}}
json.dump({**look, 'name': 'Tramontane', 'identifier': 'com.tramontane.source', 'subtitle': 'Course antigravité', 'website': repo, 'apps': [app], 'news': []}, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
