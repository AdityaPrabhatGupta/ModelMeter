import AutoGraphRoundedIcon from '@mui/icons-material/AutoGraphRounded';
import { Box, Typography } from '@mui/material';
import { Link } from 'react-router-dom';

export function Logo() { return <Box component={Link} to="/" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, color: 'text.primary', textDecoration: 'none' }} aria-label="ModelMeter home"><Box sx={{ bgcolor: 'primary.main', color: 'white', borderRadius: '7px', width: 29, height: 29, display: 'grid', placeItems: 'center' }}><AutoGraphRoundedIcon sx={{ fontSize: 20 }} /></Box><Typography fontWeight={750} letterSpacing="-0.04em" fontSize="1.17rem">ModelMeter</Typography></Box>; }
