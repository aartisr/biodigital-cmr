const destination = new URL('/', window.location.origin);
destination.searchParams.set('workspace', 'RESEARCH');
destination.searchParams.set('researchView', 'imaging');
window.location.replace(destination.toString());
