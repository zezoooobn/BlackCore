package lol.playsmp.blackcore;

import com.google.gson.JsonArray;
import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.bukkit.Bukkit;
import org.bukkit.entity.Player;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.logging.Logger;

public class SupabaseClient {

    private final String baseUrl;
    private final String serviceKey;
    private final Logger logger;

    public SupabaseClient(String baseUrl, String serviceKey, Logger logger) {
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        this.serviceKey = serviceKey;
        this.logger = logger;
    }

    public static class LinkResult {
        public final boolean success;
        public final String webUsername;

        public LinkResult(boolean success, String webUsername) {
            this.success = success;
            this.webUsername = webUsername;
        }
    }

    public LinkResult verifyLinkCode(String code, String mcUsername, String mcUuid) {
        if (baseUrl.contains("your-project-id") || serviceKey.contains("your-supabase")) {
            return new LinkResult(false, null);
        }

        try {
            URL url = new URL(baseUrl + "/rest/v1/rpc/verify_mc_link");
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setRequestProperty("apikey", serviceKey);
            conn.setRequestProperty("Authorization", "Bearer " + serviceKey);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setDoOutput(true);

            JsonObject payload = new JsonObject();
            payload.addProperty("p_code", code);
            payload.addProperty("p_mc_username", mcUsername);
            payload.addProperty("p_mc_uuid", mcUuid);

            try (OutputStream os = conn.getOutputStream()) {
                os.write(payload.toString().getBytes(StandardCharsets.UTF_8));
            }

            int status = conn.getResponseCode();
            String body = readStream(status >= 400 ? conn.getErrorStream() : conn.getInputStream());

            if (status >= 200 && status < 300) {
                JsonObject json = new JsonParser().parse(body).getAsJsonObject();
                boolean ok = json.has("success") && json.get("success").getAsBoolean();
                String webUser = json.has("web_username") && !json.get("web_username").isJsonNull()
                        ? json.get("web_username").getAsString()
                        : "";
                return new LinkResult(ok, webUser);
            } else {
                logger.warning("Supabase verify_mc_link failed (" + status + "): " + body);
            }
        } catch (Exception e) {
            logger.warning("Error calling verify_mc_link: " + e.getMessage());
        }

        return new LinkResult(false, null);
    }

    public void processPendingRewards(BlackCoreLinkPlugin plugin) {
        if (baseUrl.contains("your-project-id") || serviceKey.contains("your-supabase")) {
            return;
        }

        try {
            URL url = new URL(baseUrl + "/rest/v1/pending_rewards?delivered=eq.false&select=id,mc_username,command_to_run");
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setRequestProperty("apikey", serviceKey);
            conn.setRequestProperty("Authorization", "Bearer " + serviceKey);

            int status = conn.getResponseCode();
            if (status < 200 || status >= 300) return;

            String body = readStream(conn.getInputStream());
            JsonArray rows = new JsonParser().parse(body).getAsJsonArray();

            for (JsonElement el : rows) {
                JsonObject row = el.getAsJsonObject();
                String id = row.get("id").getAsString();
                String mcUser = row.get("mc_username").getAsString();
                String cmd = row.get("command_to_run").getAsString();

                Player online = Bukkit.getPlayerExact(mcUser);
                if (online != null && online.isOnline()) {
                    Bukkit.getScheduler().runTask(plugin, () ->
                            Bukkit.dispatchCommand(Bukkit.getConsoleSender(), cmd.replace("{player}", mcUser))
                    );
                    markRewardDelivered(id);
                }
            }
        } catch (Exception e) {
            logger.warning("Error polling pending_rewards: " + e.getMessage());
        }
    }

    private void markRewardDelivered(String rewardId) {
        try {
            URL url = new URL(baseUrl + "/rest/v1/pending_rewards?id=eq." + rewardId);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setRequestProperty("X-HTTP-Method-Override", "PATCH");
            conn.setRequestProperty("apikey", serviceKey);
            conn.setRequestProperty("Authorization", "Bearer " + serviceKey);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setDoOutput(true);

            JsonObject patch = new JsonObject();
            patch.addProperty("delivered", true);

            try (OutputStream os = conn.getOutputStream()) {
                os.write(patch.toString().getBytes(StandardCharsets.UTF_8));
            }
            conn.getResponseCode();
        } catch (Exception e) {
            logger.warning("Failed to mark reward delivered: " + e.getMessage());
        }
    }

    private String readStream(InputStream stream) throws Exception {
        if (stream == null) return "";
        StringBuilder sb = new StringBuilder();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                sb.append(line);
            }
        }
        return sb.toString();
    }
}
