package lol.playsmp.blackcore;

import org.bukkit.Bukkit;
import org.bukkit.ChatColor;
import org.bukkit.command.Command;
import org.bukkit.command.CommandExecutor;
import org.bukkit.command.CommandSender;
import org.bukkit.entity.Player;

public class LinkCommand implements CommandExecutor {

    private final BlackCoreLinkPlugin plugin;
    private final SupabaseClient supabase;

    public LinkCommand(BlackCoreLinkPlugin plugin, SupabaseClient supabase) {
        this.plugin = plugin;
        this.supabase = supabase;
    }

    @Override
    public boolean onCommand(CommandSender sender, Command command, String label, String[] args) {
        if (!(sender instanceof Player)) {
            sender.sendMessage(ChatColor.RED + "Only players can use this command.");
            return true;
        }

        Player player = (Player) sender;
        if (args.length != 1) {
            player.sendMessage(ChatColor.RED + "[BlackCore] " + ChatColor.GRAY + "الاستخدام الصحيح: " + ChatColor.WHITE + "/link <الكود>");
            return true;
        }

        final String code = args[0].trim();
        final String mcUsername = player.getName();
        final String mcUuid = player.getUniqueId().toString();

        player.sendMessage(ChatColor.DARK_GRAY + "[BlackCore] " + ChatColor.YELLOW + "جاري التحقق من الكود...");

        Bukkit.getScheduler().runTaskAsynchronously(plugin, () -> {
            SupabaseClient.LinkResult result = supabase.verifyLinkCode(code, mcUsername, mcUuid);

            Bukkit.getScheduler().runTask(plugin, () -> {
                if (!player.isOnline()) return;

                if (result.success) {
                    player.sendMessage(ChatColor.GREEN + "✔ [BlackCore] تم ربط حسابك بنجاح مع حساب الموقع: " + ChatColor.WHITE + result.webUsername);
                } else {
                    player.sendMessage(ChatColor.RED + "✖ [BlackCore] الكود غير صحيح أو منتهي الصلاحية. اطلب كود جديد من الموقع.");
                }
            });
        });

        return true;
    }
}
