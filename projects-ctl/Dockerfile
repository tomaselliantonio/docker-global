FROM python:3.12-alpine
WORKDIR /app
COPY app.py ./
RUN mkdir /data /auth && chown 65534:65534 /data /auth
USER 65534:65534
CMD ["python", "-u", "app.py"]
