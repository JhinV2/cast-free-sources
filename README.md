# Adresses des sites de Cast Free

L'app lit `sources.json` à chaque démarrage. Pour chaque site, elle prend la première adresse qui répond vraiment comme le site.

## Un site a changé d'adresse

1. Ouvre `sources.json` sur GitHub (app GitHub ou navigateur), crayon « Modifier ».
2. Mets la nouvelle adresse **en premier** dans la liste du site, entre guillemets, suivie d'une virgule :
   `"cinepulse": ["https://nouvelle-adresse.xyz", "https://cinepulse.live"]`
3. « Commit changes ». Les apps la prennent à leur prochain démarrage (5 min au plus via GitHub, 12 h au plus via la copie de secours).

Une adresse fausse ne casse rien : l'app la vérifie avant de l'adopter et garde l'ancienne sinon.

## Le robot

Toutes les 6 h, `check.mjs` vérifie chaque site (onglet Actions, « Vérifier les sites »). Un site qui a déménagé avec une redirection est mis à jour tout seul. Un site qui ne répond plus nulle part fait échouer la vérification : GitHub t'envoie un e-mail.

miaw montre une page anti-robots aux serveurs de GitHub : le robot ne peut pas le vérifier en entier. Il voit encore si son domaine disparaît ou s'il redirige ailleurs ; le reste, l'app le vérifie depuis la maison.
