# Test de trafic avec k6

[k6](https://k6.io) simule des utilisateurs RH qui parcourent l'application à travers la passerelle. Il envoie ses mesures à Prometheus, et Grafana les affiche à côté de l'état des pods.

À lancer sur un cluster de test, avec `kube-prometheus-stack` installé sous le nom `monitoring` (voir [helm/README.md](../../helm/README.md)) et les ServiceMonitors actifs. Commandes pour Git Bash, depuis la racine du dépôt.

## Préparer (une fois)

```bash
# Prometheus accepte les mesures de k6
helm upgrade monitoring prometheus-community/kube-prometheus-stack --version 96.9.5 \
  -n monitoring --reuse-values \
  --set prometheus.prometheusSpec.enableRemoteWriteReceiver=true --wait

# Compte utilisé par k6, script et tableau de bord
kubectl -n hr-platform create secret generic k6-account \
  --from-literal=EMAIL='<e-mail>' --from-literal=PASSWORD='<mot de passe>'
kubectl -n hr-platform create configmap k6-scripts --from-file=tests/load/traffic.js
kubectl -n hr-platform create configmap k6-dashboard --from-file=twee-k6.json=tests/load/dashboard.json
kubectl -n hr-platform label configmap k6-dashboard grafana_dashboard=1
```

## Lancer

Tout le trafic vient d'un seul pod. Il faut donc relever la limite de 100 requêtes par minute et par adresse pendant le test, puis la remettre.

```bash
kubectl -n hr-platform patch configmap hr-config -p '{"data":{"RATE_LIMIT_MAX_REQUESTS":"1000000"}}'
kubectl -n hr-platform rollout restart deploy/core-service
kubectl -n hr-platform rollout status deploy/core-service

kubectl -n hr-platform delete job k6-traffic --ignore-not-found
kubectl -n hr-platform apply -f tests/load/job.yaml
kubectl -n hr-platform logs -f job/k6-traffic      # bilan à la fin (2 min 40 s)
```

Voir les courbes : `kubectl -n monitoring port-forward svc/monitoring-grafana 3300:80`, puis http://localhost:3300/d/twee-k6.

## Tester les pods

Vers 1 min 30 s, dans un autre terminal :

```bash
kubectl -n hr-platform get pods -w                                  # observer
kubectl -n hr-platform delete pod <un pod core-service>             # panne
```

## Remettre la limite

```bash
kubectl -n hr-platform patch configmap hr-config -p '{"data":{"RATE_LIMIT_MAX_REQUESTS":"100"}}'
kubectl -n hr-platform rollout restart deploy/core-service
```

## Résultat du 25/12/2026 (kind, 3 nœuds sur une machine)

40 utilisateurs simulés, 22 600 requêtes, 141 requêtes par seconde en moyenne, 95 % des réponses en moins de 169 ms. Core est passé de 2 à 5 répliques. Un pod Core et un pod d'authentification ont été supprimés pendant le pic : une seule requête a échoué.

![Tableau de bord Grafana pendant le test](resultat.png)
