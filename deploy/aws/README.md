# Déploiement sur AWS EC2

Une machine EC2 avec k3s, Dapr et le chart `helm/hr-platform`, publiée en HTTPS. Testé le 25/12/2026.

`HOTE` désigne ci-dessous `twee-recru.<IP avec des tirets>.sslip.io`, par exemple `twee-recru.203-0-113-10.sslip.io`.

1. **Machine** : Ubuntu 24.04, `m7i-flex.large` (8 Go), disque de 30 Go, `setup.sh` en *user data*. Pare-feu : 80 et 443 publics, 22 limité à votre adresse IP. Ne pas ouvrir 30080 ni 30100.
2. **Code** : copier le dépôt dans `~/app`, puis `cd ~/app` et `export KUBECONFIG=~/.kube/config`.
3. **Images** : k3s utilise Docker, il suffit donc de les construire sur la machine.
   ```bash
   R=ghcr.io/mohamed-hedi-khomssi
   docker build -t $R/pfa2-gateway:aws ./gateway
   docker build -t $R/pfa2-auth-service:aws ./back
   docker build -t $R/pfa2-core-service:aws ./core-service
   docker build -t $R/pfa2-ai-agent-service:aws ./ai-agent-service
   docker build -t $R/pfa2-front:aws ./front \
     --build-arg NEXT_PUBLIC_API_URL=https://HOTE/api \
     --build-arg NEXT_PUBLIC_CORE_API_URL=https://HOTE/api/v1 \
     --build-arg NEXT_PUBLIC_AI_WS_URL=wss://HOTE
   ```
4. **Secret** : `kubectl create namespace hr-platform`, puis créer `hr-secrets` comme dans [02-secret.yaml.example](../../k8s/02-secret.yaml.example). Avec la base de test de `mongo.yaml`, `MONGO_URI` et `MONGODB_URI` valent `mongodb://test-mongo:27017/hr`. Cette base n'a pas de mot de passe et reste interne au cluster : ne pas y mettre de vraies données.
5. **Application** : copier `values-aws.example.yaml` en `values-aws.yaml` et y mettre l'hôte.
   ```bash
   kubectl -n hr-platform apply -f deploy/aws/mongo.yaml
   helm repo add dapr https://dapr.github.io/helm-charts/
   helm upgrade --install dapr dapr/dapr --version 1.19.3 -n dapr-system --create-namespace --wait
   helm upgrade --install hr-platform helm/hr-platform -n hr-platform \
     -f helm/hr-platform/values-dapr.yaml -f deploy/aws/values-aws.yaml --wait
   ```
6. **Administrateur, avant d'ouvrir le site** : le premier compte inscrit devient ADMIN. Le créer avec `POST http://127.0.0.1:30080/api/register`.
7. **HTTPS** : adapter `Caddyfile.example`, le copier dans `/etc/caddy/Caddyfile`, puis `sudo systemctl restart caddy`.

La machine est facturée tant qu'elle existe (environ 2,65 $ par jour). Pour arrêter les frais, la supprimer (*Terminate*) ; son disque est supprimé avec elle.
