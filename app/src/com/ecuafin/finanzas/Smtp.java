package com.ecuafin.finanzas;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet6Address;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Base64;
import java.util.Date;
import java.util.List;
import java.util.Locale;

import javax.net.ssl.SSLException;
import javax.net.ssl.SSLParameters;
import javax.net.ssl.SSLSocket;
import javax.net.ssl.SSLSocketFactory;

/** Cliente SMTP mínimo. Exige siempre conexión cifrada y certificado válido. */
final class Smtp implements Closeable {
    /** RETRY: probar más tarde. FAIL: hay que corregir algo. UNSURE: pudo haberse entregado. */
    enum Kind { RETRY, FAIL, UNSURE }

    static final class Failure extends Exception {
        private static final long serialVersionUID = 1L;
        final Kind kind;

        Failure(Kind kind, String msg) {
            super(msg);
            this.kind = kind;
        }
    }

    static final class Mail {
        String fromName = "", from = "", to = "", bcc = "", reply = "", subject = "", html = "", text = "", pdfName = "", id = "", logoType = "image/png";
        byte[] pdf, logo;
    }

    private Socket socket;
    private InputStream in;
    private OutputStream out;
    private String caps = "";

    static void send(String host, int port, boolean startTls, String user, String pass, Mail m) throws Failure {
        boolean data = false;
        byte[] body = build(m);
        try (Smtp s = new Smtp()) {
            s.open(host, port, startTls);
            s.login(user, pass);
            s.command("MAIL FROM:<" + address(m.from) + ">", 2);
            s.command("RCPT TO:<" + address(m.to) + ">", 2);
            if (!m.bcc.isEmpty() && !m.bcc.equalsIgnoreCase(m.to)) s.command("RCPT TO:<" + address(m.bcc) + ">", 2);
            s.command("DATA", 3);
            data = true;
            s.out.write(body);
            s.out.write("\r\n.\r\n".getBytes(StandardCharsets.US_ASCII));
            s.out.flush();
            s.expect(2);
            data = false;
            try {
                s.command("QUIT", 2);
            } catch (IOException | Failure e) {
                // el servidor ya aceptó el correo
            }
        } catch (SSLException e) {
            if (data) throw new Failure(Kind.UNSURE, "Se cortó la conexión al terminar. Pregunta al cliente antes de reenviar.");
            throw new Failure(Kind.FAIL, "No se pudo crear una conexión segura. Revisa el servidor, el puerto y la seguridad.");
        } catch (IOException e) {
            if (data) throw new Failure(Kind.UNSURE, "Se cortó la conexión al terminar. Pregunta al cliente antes de reenviar.");
            throw new Failure(Kind.RETRY, "No se pudo conectar con el servidor de correo.");
        }
    }

    private void open(String host, int port, boolean startTls) throws IOException, Failure {
        Socket raw = new Socket();
        socket = raw;
        raw.connect(new InetSocketAddress(host, port), 20_000);
        raw.setSoTimeout(60_000);
        if (!startTls) secure(host, port);
        else streams();
        expect(2);
        hello();
        if (startTls) {
            if (!caps.contains("STARTTLS")) throw new Failure(Kind.FAIL, "El servidor no admite STARTTLS en ese puerto.");
            command("STARTTLS", 2);
            secure(host, port);
            hello();
        }
    }

    private void secure(String host, int port) throws IOException {
        SSLSocket t = (SSLSocket) ((SSLSocketFactory) SSLSocketFactory.getDefault()).createSocket(socket, host, port, true);
        socket = t;
        SSLParameters p = t.getSSLParameters();
        p.setEndpointIdentificationAlgorithm("HTTPS"); // el certificado debe corresponder al servidor
        t.setSSLParameters(p);
        t.startHandshake();
        streams();
    }

    private void streams() throws IOException {
        in = new BufferedInputStream(socket.getInputStream());
        out = new BufferedOutputStream(socket.getOutputStream());
    }

    private void hello() throws IOException, Failure {
        String ip = socket.getLocalAddress().getHostAddress();
        int zone = ip.indexOf('%');
        if (zone > 0) ip = ip.substring(0, zone);
        caps = command("EHLO [" + (socket.getLocalAddress() instanceof Inet6Address ? "IPv6:" : "") + ip + "]", 2).toUpperCase(Locale.ROOT);
    }

    private void login(String user, String pass) throws IOException, Failure {
        try {
            if (caps.matches("(?s).*AUTH[ =][^\n]*PLAIN.*")) command("AUTH PLAIN " + b64(("\0" + user + "\0" + pass).getBytes(StandardCharsets.UTF_8)), 2);
            else {
                command("AUTH LOGIN", 3);
                command(b64(user.getBytes(StandardCharsets.UTF_8)), 3);
                command(b64(pass.getBytes(StandardCharsets.UTF_8)), 2);
            }
        } catch (Failure e) {
            if (e.kind == Kind.FAIL) throw new Failure(Kind.FAIL, "El servidor rechazó el usuario o la contraseña.");
            throw e;
        }
    }

    private String command(String line, int ok) throws IOException, Failure {
        out.write((line + "\r\n").getBytes(StandardCharsets.UTF_8));
        out.flush();
        return expect(ok);
    }

    private String expect(int ok) throws IOException, Failure {
        StringBuilder all = new StringBuilder();
        String line;
        do {
            line = readLine();
            if (line.length() < 3) throw new IOException("respuesta no válida");
            all.append(line).append('\n');
            if (all.length() > 65_536) throw new IOException("respuesta demasiado larga");
        } while (line.length() > 3 && line.charAt(3) == '-');
        char c = line.charAt(0);
        if (c == '0' + ok) return all.toString();
        String clean = line.replaceAll("[^\\x20-\\x7E]", " ");
        throw new Failure(c == '4' ? Kind.RETRY : Kind.FAIL, "El servidor respondió: " + clean.substring(0, Math.min(150, clean.length())));
    }

    private String readLine() throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) != '\n') {
            if (c < 0) throw new IOException("conexión cerrada");
            if (c != '\r') b.write(c);
            if (b.size() > 8192) throw new IOException("línea demasiado larga");
        }
        return new String(b.toByteArray(), StandardCharsets.UTF_8);
    }

    @Override
    public void close() {
        try {
            if (socket != null) socket.close();
        } catch (IOException e) {
            // ya estaba cerrada
        }
    }

    /* ---------- formato del mensaje ---------- */

    static String address(String a) throws Failure {
        if (!a.matches("[A-Za-z0-9._%+\\-]+@[A-Za-z0-9.\\-]+\\.[A-Za-z]{2,}")) throw new Failure(Kind.FAIL, "La dirección de correo no es válida.");
        return a;
    }

    private static String b64(byte[] b) {
        return Base64.getEncoder().encodeToString(b);
    }

    private static String mime(byte[] b) {
        return Base64.getMimeEncoder(76, new byte[]{'\r', '\n'}).encodeToString(b);
    }

    /** Cabeceras con acentos (RFC 2047), sin saltos de línea que permitan inyectar otras. */
    static String header(String s) {
        String clean = s.replaceAll("[\\r\\n\\t]+", " ").trim();
        List<String> parts = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        for (int i = 0; i < clean.length(); ) {
            int cp = clean.codePointAt(i);
            String ch = new String(Character.toChars(cp));
            if ((cur + ch).getBytes(StandardCharsets.UTF_8).length > 42) {
                parts.add(cur.toString());
                cur.setLength(0);
            }
            cur.append(ch);
            i += ch.length();
        }
        parts.add(cur.toString());
        StringBuilder o = new StringBuilder();
        for (String p : parts) o.append(o.length() > 0 ? "\r\n " : "").append("=?UTF-8?B?").append(b64(p.getBytes(StandardCharsets.UTF_8))).append("?=");
        return o.toString();
    }

    static byte[] build(Mail m) throws Failure {
        String x = "ef_" + Long.toHexString(System.nanoTime()) + "_", n = "\r\n", domain = address(m.from).substring(m.from.indexOf('@') + 1);
        StringBuilder s = new StringBuilder();
        s.append("Date: ").append(new SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss Z", Locale.US).format(new Date())).append(n);
        s.append("From: ").append(m.fromName.isEmpty() ? "" : header(m.fromName) + n + " ").append('<').append(m.from).append('>').append(n);
        s.append("To: <").append(address(m.to)).append('>').append(n);
        if (!m.reply.isEmpty()) s.append("Reply-To: <").append(address(m.reply)).append('>').append(n);
        s.append("Subject: ").append(header(m.subject)).append(n);
        s.append("Message-ID: <").append(m.id.replaceAll("[^A-Za-z0-9]", "")).append('@').append(domain).append('>').append(n);
        s.append("MIME-Version: 1.0").append(n);
        s.append("Content-Type: multipart/mixed; boundary=\"").append(x).append("m\"").append(n).append(n);
        s.append("--").append(x).append('m').append(n).append("Content-Type: multipart/related; type=\"multipart/alternative\"; boundary=\"").append(x).append("r\"").append(n).append(n);
        s.append("--").append(x).append('r').append(n).append("Content-Type: multipart/alternative; boundary=\"").append(x).append("a\"").append(n).append(n);
        part(s, x + "a", "Content-Type: text/plain; charset=UTF-8", m.text.getBytes(StandardCharsets.UTF_8));
        part(s, x + "a", "Content-Type: text/html; charset=UTF-8", m.html.getBytes(StandardCharsets.UTF_8));
        s.append("--").append(x).append("a--").append(n);
        if (m.logo != null) part(s, x + "r", "Content-Type: " + m.logoType + n + "Content-ID: <logo>" + n + "Content-Disposition: inline; filename=\"logo." + (m.logoType.endsWith("png") ? "png" : "jpg") + "\"", m.logo);
        s.append("--").append(x).append("r--").append(n);
        if (m.pdf != null) {
            String name = m.pdfName.replaceAll("[^A-Za-z0-9._\\-]", "");
            part(s, x + "m", "Content-Type: application/pdf; name=\"" + name + "\"" + n + "Content-Disposition: attachment; filename=\"" + name + "\"", m.pdf);
        }
        s.append("--").append(x).append("m--");
        return s.toString().getBytes(StandardCharsets.US_ASCII);
    }

    private static void part(StringBuilder s, String boundary, String headers, byte[] body) {
        s.append("--").append(boundary).append("\r\n").append(headers).append("\r\nContent-Transfer-Encoding: base64\r\n\r\n").append(mime(body)).append("\r\n");
    }
}
