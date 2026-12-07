package com.kcq101.parlaytv

import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.Inet4Address
import java.net.InetSocketAddress
import java.net.NetworkInterface
import java.net.ServerSocket
import java.net.Socket
import java.net.URLDecoder
import java.util.concurrent.Executors

/**
 * A tiny web server on the TV, so a phone on the same Wi-Fi can open http://<tv-ip>:8080
 * and control the overlay. Nothing leaves the house.
 */
class ControlServer(
    private val port: Int,
    private val page: () -> String,
    private val api: (path: String, query: Map<String, String>) -> String
) {
    private var socket: ServerSocket? = null
    private val pool = Executors.newFixedThreadPool(3)
    @Volatile private var running = false

    fun start() {
        if (running) return
        running = true
        Thread({
            try {
                val ss = ServerSocket().apply { reuseAddress = true; bind(InetSocketAddress(port)) }
                socket = ss
                while (running) {
                    val c = try { ss.accept() } catch (e: Exception) { break }
                    pool.execute { serve(c) }
                }
            } catch (e: Exception) {
                running = false
            }
        }, "control-server").start()
    }

    fun stop() {
        running = false
        try { socket?.close() } catch (_: Exception) {}
        pool.shutdownNow()
    }

    private fun serve(c: Socket) {
        c.use { sock ->
            try {
                sock.soTimeout = 5000
                val r = BufferedReader(InputStreamReader(sock.getInputStream()))
                val first = r.readLine() ?: return
                while (true) { val h = r.readLine() ?: break; if (h.isEmpty()) break }
                val target = first.split(" ").getOrNull(1) ?: "/"
                val path = target.substringBefore("?")
                val query = target.substringAfter("?", "").split("&").filter { it.contains("=") }.associate {
                    URLDecoder.decode(it.substringBefore("="), "UTF-8") to URLDecoder.decode(it.substringAfter("="), "UTF-8")
                }
                val (type, body) = when {
                    path == "/" || path == "/index.html" -> "text/html; charset=utf-8" to page()
                    path.startsWith("/api/") -> "application/json; charset=utf-8" to api(path, query)
                    else -> "text/plain; charset=utf-8" to "Not found"
                }
                val bytes = body.toByteArray(Charsets.UTF_8)
                val status = if (type.startsWith("text/plain")) "404 Not Found" else "200 OK"
                val head = "HTTP/1.1 $status\r\nContent-Type: $type\r\nContent-Length: ${bytes.size}\r\n" +
                    "Cache-Control: no-store\r\nConnection: close\r\n\r\n"
                val out = sock.getOutputStream()
                out.write(head.toByteArray(Charsets.US_ASCII))
                out.write(bytes)
                out.flush()
            } catch (_: Exception) {
            }
        }
    }

    companion object {
        /** The TV's address on the home network, e.g. 192.168.86.245. */
        fun localIp(): String? = try {
            NetworkInterface.getNetworkInterfaces().toList()
                .filter { it.isUp && !it.isLoopback }
                .flatMap { it.inetAddresses.toList() }
                .filterIsInstance<Inet4Address>()
                .firstOrNull { it.isSiteLocalAddress }?.hostAddress
        } catch (e: Exception) { null }
    }
}
