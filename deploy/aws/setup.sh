#!/bin/bash
# EC2 user data: Ubuntu 24.04, Docker, k3s, Helm and Caddy. Log: /var/log/twee-setup.log
exec >/var/log/twee-setup.log 2>&1; set -x
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -yq docker.io docker-buildx debian-keyring debian-archive-keyring apt-transport-https curl gnupg
usermod -aG docker ubuntu
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
apt-get update -q; apt-get install -yq caddy
curl -sfL https://get.k3s.io | INSTALL_K3S_EXEC="server --docker --disable traefik --disable servicelb --write-kubeconfig-mode 600" sh -
curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash
mkdir -p /home/ubuntu/.kube; cp /etc/rancher/k3s/k3s.yaml /home/ubuntu/.kube/config; chown -R ubuntu:ubuntu /home/ubuntu/.kube; chmod 600 /home/ubuntu/.kube/config
touch /var/log/twee-setup.done
