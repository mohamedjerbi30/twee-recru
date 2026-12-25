{{- define "hr-platform.commonLabels" -}}
app.kubernetes.io/part-of: twee-recru
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ .Chart.Name }}-{{ .Chart.Version }}
{{- end -}}

{{- define "hr-platform.podAntiAffinity" -}}
affinity:
  podAntiAffinity:
    preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 100
        podAffinityTerm:
          labelSelector:
            matchLabels:
              app: {{ . }}
          topologyKey: kubernetes.io/hostname
{{- end -}}

{{- define "hr-platform.imagePullSecrets" -}}
{{- if .Values.global.imagePullSecret }}
imagePullSecrets:
  - name: {{ .Values.global.imagePullSecret }}
{{- end }}
{{- end -}}

{{- define "hr-platform.daprAnnotations" -}}
checksum/dapr: {{ include (print .root.Template.BasePath "/dapr.yaml") .root | sha256sum }}
dapr.io/enabled: "true"
dapr.io/app-id: {{ .app | quote }}
dapr.io/app-port: {{ .port | quote }}
dapr.io/config: {{ printf "%s-config" .app | quote }}
dapr.io/app-token-secret: "dapr-app-token"
dapr.io/sidecar-cpu-request: "50m"
dapr.io/sidecar-memory-request: "64Mi"
dapr.io/sidecar-memory-limit: "256Mi"
{{- end -}}
