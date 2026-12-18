import { useState } from 'react';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import { AppBar, Box, Button, Container, Drawer, IconButton, Stack, Toolbar } from '@mui/material';
import { Link, Outlet } from 'react-router-dom';
import { Logo } from '../components/Logo';

export function MarketingLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const closeMenu = () => setMobileMenuOpen(false);

  return (
    <Box>
      <AppBar
        position="sticky"
        color="transparent"
        elevation={0}
        sx={{ bgcolor: 'rgba(255,255,255,.88)', backdropFilter: 'blur(12px)', borderBottom: 1, borderColor: 'divider' }}
      >
        <Container maxWidth="lg">
          <Toolbar disableGutters sx={{ minHeight: '68px !important', justifyContent: 'space-between' }}>
            <Logo />
            <Stack direction="row" spacing={1} alignItems="center" sx={{ display: { xs: 'none', sm: 'flex' } }}>
              <Button component="a" href="/#how-it-works" color="inherit">
                How it works
              </Button>
              <Button component={Link} to="/analyze" variant="contained">
                Analyze your spend
              </Button>
            </Stack>
            <IconButton
              sx={{ display: { xs: 'inline-flex', sm: 'none' } }}
              aria-label="Open navigation"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation-drawer"
              onClick={() => setMobileMenuOpen(true)}
            >
              <MenuRoundedIcon />
            </IconButton>
          </Toolbar>
        </Container>
      </AppBar>
      <Drawer
        id="mobile-navigation-drawer"
        anchor="right"
        open={mobileMenuOpen}
        onClose={closeMenu}
        PaperProps={{ sx: { width: 280, p: 2.5 } }}
      >
        <Stack direction="row" alignItems="center" justifyContent="space-between" mb={3}>
          <Logo />
          <IconButton aria-label="Close navigation" onClick={closeMenu}>
            <CloseRoundedIcon />
          </IconButton>
        </Stack>
        <Stack component="nav" aria-label="Mobile navigation" gap={1.5}>
          <Button
            component="a"
            href="/#how-it-works"
            color="inherit"
            fullWidth
            sx={{ justifyContent: 'flex-start' }}
            onClick={closeMenu}
          >
            How it works
          </Button>
          <Button component={Link} to="/analyze" variant="contained" fullWidth onClick={closeMenu}>
            Analyze your spend
          </Button>
        </Stack>
      </Drawer>
      <Outlet />
      <Box component="footer" sx={{ py: 4, borderTop: 1, borderColor: 'divider', bgcolor: 'white' }}>
        <Container maxWidth="lg">
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={1}>
            <Logo />
            <Box component="span" sx={{ color: 'text.secondary', fontSize: '.875rem' }}>
              © {new Date().getFullYear()} ModelMeter. Built for clearer AI spend.
            </Box>
          </Stack>
        </Container>
      </Box>
    </Box>
  );
}
