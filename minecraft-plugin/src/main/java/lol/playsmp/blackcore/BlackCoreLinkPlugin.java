package lol.playsmp.blackcore;

import org.bukkit.Bukkit;
import org.bukkit.plugin.java.JavaPlugin;

public class BlackCoreLinkPlugin extends JavaPlugin {

    private SupabaseClient supabaseClient;

    @Override
    public void onEnable() {
        saveDefaultConfig();

        String url = getConfig().getString("supabase.url", "").trim();
        String serviceKey = getConfig().getString("supabase.service-role-key", "").trim();

        this.supabaseClient = new SupabaseClient(url, serviceKey, getLogger());

        if (getCommand("link") != null) {
            getCommand("link").setExecutor(new LinkCommand(this, supabaseClient));
        }

        if (url.contains("your-project-id") || serviceKey.contains("your-supabase")) {
            getLogger().warning("Please configure supabase.url and supabase.service-role-key in config.yml!");
        } else {
            getLogger().info("BlackCoreLink enabled and connected to Supabase.");
        }

        long pollSeconds = getConfig().getLong("rewards.poll-interval-seconds", 30);
        if (pollSeconds > 0) {
            Bukkit.getScheduler().runTaskTimerAsynchronously(this, () -> {
                supabaseClient.processPendingRewards(this);
            }, 20L * 15, 20L * pollSeconds);
        }
    }
}
