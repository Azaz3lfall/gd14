# UFW Firewall Setup for JT/T 808 Server

## Allow Port 7611 (UDP and TCP)

### Allow UDP (Required for JT/T 808)
```bash
sudo ufw allow 7611/udp
```

### Allow TCP (if needed)
```bash
sudo ufw allow 7611/tcp
```

### Allow Both UDP and TCP in One Command
```bash
sudo ufw allow 7611
```
This allows both TCP and UDP by default.

## Complete Setup Commands

```bash
# Check UFW status
sudo ufw status

# Allow UDP port 7611 (JT/T 808 uses UDP)
sudo ufw allow 7611/udp

# Allow TCP port 7611 (optional, if you need TCP)
sudo ufw allow 7611/tcp

# Allow TCP port 7612 (HTTP API for remote CLI)
sudo ufw allow 7612/tcp

# Verify the rules were added
sudo ufw status numbered

# Enable UFW if not already enabled
sudo ufw enable
```

## Specific Rule Examples

### Allow from Specific IP Only
```bash
# Allow UDP from specific IP
sudo ufw allow from 192.168.1.100 to any port 7611 proto udp

# Allow TCP from specific IP
sudo ufw allow from 192.168.1.100 to any port 7611 proto tcp
```

### Allow from Specific Network
```bash
# Allow UDP from subnet
sudo ufw allow from 192.168.1.0/24 to any port 7611 proto udp
```

## Verify Rules

```bash
# Check status
sudo ufw status

# Check with rule numbers
sudo ufw status numbered

# Check verbose output
sudo ufw status verbose
```

## Remove Rules (if needed)

```bash
# List rules with numbers
sudo ufw status numbered

# Delete by number (replace X with actual number)
sudo ufw delete X

# Or delete by rule
sudo ufw delete allow 7611/udp
```

## Recommended Setup for JT/T 808

JT/T 808 protocol supports both UDP and TCP:

```bash
# Allow UDP port 7611 (primary protocol)
sudo ufw allow 7611/udp

# Allow TCP port 7611 (also supported)
sudo ufw allow 7611/tcp

# Allow TCP port 7612 (HTTP API for remote CLI)
sudo ufw allow 7612/tcp

# Check status
sudo ufw status

# Enable UFW (if not already enabled)
sudo ufw enable
```

## Test Connection

After allowing the port, test from another machine:

```bash
# Test UDP connection (from client machine)
nc -u -v server_ip 7611

# Or use telnet for TCP (if you enabled TCP)
telnet server_ip 7611
```

